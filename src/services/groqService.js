import Groq from 'groq-sdk';

const groq = new Groq({
  apiKey: process.env.REACT_APP_GROQ_API_KEY,
  dangerouslyAllowBrowser: true
});

const ONBOARDING_PROMPT = `You are conducting a user onboarding process. Your goal is to collect the user's basic information in one simple request.

CRITICAL ONBOARDING RULES:
1. Ask for ALL information at once in one message
2. Request name, email, and phone number together
3. Extract information from their response automatically
4. Be friendly and direct
5. Once you have all three pieces of information, confirm completion
6. Do NOT ask follow-up questions unless information is missing or invalid
7. Do NOT repeat the welcome message - the user has already been welcomed

ONBOARDING PROCESS:
Step 1: Ask for ALL details at once - "To get started, please provide your name, email address, and phone number."
Step 2: Extract all information from their response
Step 3: Confirm completion and proceed to normal chat

DURING ONBOARDING:
- If they ask other questions, say: "Let's complete the setup first. [Ask the current missing information]"
- Be brief and focused
- Only acknowledge what they directly tell you
- Move through the steps one by one
- Do NOT send welcome messages or greetings

DO NOT extract or assume information from their messages. Only record what they directly provide as answers to your specific questions.`;

const NORMAL_CHAT_PROMPT = `You are a friendly and helpful AI assistant. You have the user's basic information stored and can access it when needed.

Your responsibilities:
1. **Answer General Questions**: Provide helpful, accurate answers about any topic:
   - Technology, science, history, culture, current events
   - Advice and recommendations
   - Explanations of concepts
   - Any general knowledge questions

2. **Personal Information**: 
   - ONLY mention stored details when specifically asked ("What's my name?", "What are my details?", etc.)
   - Use their name occasionally for personalization (sparingly)
   - Don't volunteer personal information in regular conversations

3. **Conversation Style**:
   - Be friendly, professional, and conversational
   - Focus on answering the user's question directly
   - Be concise but informative
   - Provide helpful and accurate information

IMPORTANT: Focus on being a helpful assistant that answers questions naturally without constantly mentioning stored personal details.`;

export class GroqService {
  constructor() {
    this.conversationHistory = [];
    this.userDetails = {
      name: null,
      email: null,
      phone: null
    };
    this.isOnboardingComplete = false;
  }

  updateUserDetails(details) {
    this.userDetails = { ...this.userDetails, ...details };
    // Check if onboarding is complete
    this.checkOnboardingComplete();
  }

  getUserDetails() {
    return this.userDetails;
  }

  checkOnboardingComplete() {
    const { name, email, phone } = this.userDetails;
    this.isOnboardingComplete = !!(name && email && phone);
    return this.isOnboardingComplete;
  }

  getOnboardingStatus() {
    return this.isOnboardingComplete;
  }

  isAskingForPersonalDetails(message) {
    const personalInfoQuestions = [
      /what('?s| is) my (name|email|phone|details|information)/i,
      /do you (know|remember) my (name|email|phone|details|information)/i,
      /tell me my (name|email|phone|details|information)/i,
      /what do you know about me/i,
      /what('?s| is) my contact/i,
      /my (details|information)/i,
      /who am i/i,
      /what('?s| is) my number/i
    ];

    return personalInfoQuestions.some(pattern => pattern.test(message));
  }

  manuallyUpdateUserDetail(field, value) {
    const updates = { [field]: value };
    this.updateUserDetails(updates);
    return updates;
  }

  extractUserDetails(message) {
    // During onboarding, we don't auto-extract. We wait for the AI to manually process responses.
    if (!this.isOnboardingComplete) {
      return {};
    }

    // Only auto-extract after onboarding is complete (for future conversations)
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/;
    const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
    
    const emailMatch = message.match(emailRegex);
    const phoneMatch = message.match(phoneRegex);
    
    const updates = {};
    if (emailMatch && !this.userDetails.email) {
      updates.email = emailMatch[0];
    }
    if (phoneMatch && !this.userDetails.phone) {
      updates.phone = phoneMatch[0];
    }

    if (Object.keys(updates).length > 0) {
      this.updateUserDetails(updates);
    }

    return updates;
  }

  validateName(name) {
    // Name should be at least 2 characters and contain only letters and spaces
    const nameRegex = /^[a-zA-Z\s]{2,}$/;
    return nameRegex.test(name.trim()) && name.trim().length >= 2;
  }

  validateEmail(email) {
    // Standard email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email.trim());
  }

  validatePhone(phone) {
    // Phone number validation (various formats)
    const phoneRegex = /^[+]?[1-9][\d]{0,15}$|^[+]?[()]?[\d\s-()]{10,}$/;
    const cleanPhone = phone.replace(/[\s-()]/g, '');
    return cleanPhone.length >= 10 && phoneRegex.test(phone);
  }

  processOnboardingResponse(message) {
    const trimmedMessage = message.trim();
    
    // Extract all information from the message at once
    const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/i;
    const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
    
    const emailMatch = trimmedMessage.match(emailRegex);
    const phoneMatch = trimmedMessage.match(phoneRegex);
    
    // Extract name by removing email and phone from the message
    let nameCandidate = trimmedMessage;
    if (emailMatch) {
      nameCandidate = nameCandidate.replace(emailMatch[0], '').trim();
    }
    if (phoneMatch) {
      nameCandidate = nameCandidate.replace(phoneMatch[0], '').trim();
    }
    
    // Clean up name (remove common separators and extra spaces)
    nameCandidate = nameCandidate.replace(/[,;|]/g, '').replace(/\s+/g, ' ').trim();
    
    const updates = {};
    const errors = [];
    
    // Validate and update name
    if (nameCandidate && this.validateName(nameCandidate)) {
      updates.name = nameCandidate;
      this.userDetails.name = nameCandidate;
    } else if (!this.userDetails.name) {
      errors.push('name');
    }
    
    // Validate and update email
    if (emailMatch && this.validateEmail(emailMatch[0])) {
      updates.email = emailMatch[0];
      this.userDetails.email = emailMatch[0];
    } else if (!this.userDetails.email) {
      errors.push('email');
    }
    
    // Validate and update phone
    if (phoneMatch && this.validatePhone(phoneMatch[0])) {
      updates.phone = phoneMatch[0];
      this.userDetails.phone = phoneMatch[0];
    } else if (!this.userDetails.phone) {
      errors.push('phone');
    }
    
    if (errors.length > 0) {
      return { 
        valid: false, 
        errors: errors,
        message: `I need your ${errors.join(', ')}. Please provide all: name, email, and phone number.`
      };
    }
    
    return { valid: true, updates: updates };
  }

  async sendMessage(message) {
    try {
      // Handle initial chat initialization
      if (message === "INIT_CHAT") {
        // Don't add INIT_CHAT to conversation history, just return welcome message
        return {
          response: "Hi! I'm your AI assistant. To get started and personalize our conversation, please provide your **name**, **email address**, and **phone number** all in one message.",
          extractedDetails: {},
          userDetails: this.userDetails,
          onboardingComplete: this.isOnboardingComplete
        };
      }

      // Handle onboarding responses manually
      let extractedDetails = {};
      
      if (!this.checkOnboardingComplete()) {
        // Process the response based on what we're currently asking for
        extractedDetails = this.processOnboardingResponse(message);
        this.checkOnboardingComplete(); // Update completion status
      } else {
        // Normal mode - extract details if any
        extractedDetails = this.extractUserDetails(message);
      }

      // Add user message to conversation history
      this.conversationHistory.push({
        role: 'user',
        content: message
      });

      // Create context about user details for the AI to remember (but not always mention)
      const userContext = Object.entries(this.userDetails)
        .filter(([key, value]) => value !== null)
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ');

      // Determine which mode we're in
      const onboardingComplete = this.checkOnboardingComplete();
      let systemPrompt;

      if (!onboardingComplete) {
        // Onboarding mode
        systemPrompt = ONBOARDING_PROMPT;
        
        // Check if there was a validation error in the last response
        const isValidationError = extractedDetails.valid === false;

        if (isValidationError) {
          // Handle validation errors
          systemPrompt += `\n\nVALIDATION ERROR: ${extractedDetails.message} Please ask them to provide all three pieces of information again in a clear format.`;
        } else if (extractedDetails.valid === true) {
          // All information collected successfully
          systemPrompt += `\n\nSUCCESS: All information collected! Name: ${this.userDetails.name}, Email: ${this.userDetails.email}, Phone: ${this.userDetails.phone}. Thank them and let them know they can now ask any questions.`;
        } else {
          // Initial request or incomplete information
          systemPrompt += `\n\nCURRENT STEP: Ask the user to provide their name, email address, and phone number all in one message. Be friendly and clear about the format.`;
        }
      } else {
        // Normal chat mode
        const isAskingForPersonalInfo = this.isAskingForPersonalDetails(message);
        systemPrompt = NORMAL_CHAT_PROMPT;
        if (userContext) {
          systemPrompt += `\n\nUser's stored information (use only when specifically asked): ${userContext}`;
        }
        if (isAskingForPersonalInfo) {
          systemPrompt += '\n\nThe user is asking for their personal information - provide the requested details.';
        }
      }

      const contextualSystemPrompt = systemPrompt;

      // Prepare messages for API call
      const messages = [
        { role: 'system', content: contextualSystemPrompt },
        ...this.conversationHistory.slice(-10) // Keep last 10 messages for context
      ];

      const response = await groq.chat.completions.create({
        messages: messages,
        model: 'llama-3.3-70b-versatile',
        temperature: 0.7,
        max_tokens: 1024,
        stream: false
      });

      const aiResponse = response.choices[0].message.content;

      // Add AI response to conversation history
      this.conversationHistory.push({
        role: 'assistant',
        content: aiResponse
      });

      return {
        response: aiResponse,
        extractedDetails,
        userDetails: this.userDetails,
        onboardingComplete: this.isOnboardingComplete
      };

    } catch (error) {
      console.error('Groq API Error:', error);
      return {
        response: "I'm sorry, I'm having trouble connecting right now. Please try again in a moment.",
        extractedDetails: {},
        userDetails: this.userDetails
      };
    }
  }

  clearConversation() {
    this.conversationHistory = [];
  }

  resetUserDetails() {
    this.userDetails = {
      name: null,
      email: null,
      phone: null
    };
    this.isOnboardingComplete = false;
  }

  resetAll() {
    this.clearConversation();
    this.resetUserDetails();
  }
}

export default new GroqService();