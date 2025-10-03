import Groq from 'groq-sdk';

const groq = new Groq({
  apiKey: process.env.REACT_APP_GROQ_API_KEY,
  dangerouslyAllowBrowser: true
});

const ONBOARDING_PROMPT = `You are conducting a user onboarding process. Your goal is to collect only the user's phone number and immediately switch to normal conversation.

CRITICAL ONBOARDING RULES:
1. Ask for ONLY the phone number - nothing else
2. Once you receive a valid phone number, IMMEDIATELY thank them and tell them you're ready to help
3. Do NOT ask follow-up questions about the phone number
4. Do NOT ask what they want to know about phone numbers
5. Do NOT repeat the welcome message

ONBOARDING PROCESS:
Step 1: Ask for phone number only - "Welcome! I'm here to help you with any questions. To get started, please provide your phone number."
Step 2: When they provide phone number, say: "Thank you for sharing! Let me know your questions - I'm here to help you."
Step 3: STOP onboarding - switch to normal helpful conversation

CRITICAL: After receiving the phone number, DO NOT ask any questions about phone numbers or what they want to know. Just thank them and wait for their actual questions.`;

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
    this.userPhone = null;
    this.isOnboardingComplete = false;
  }

  updateUserPhone(phone) {
    this.userPhone = phone;
    this.isOnboardingComplete = true;
  }

  getUserPhone() {
    return this.userPhone;
  }

  checkOnboardingComplete() {
    this.isOnboardingComplete = !!this.userPhone;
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

  extractUserDetails(message) {
    // No auto-extraction needed in phone-only system
    return {};
  }



  validatePhone(phone) {
    // Phone number validation - simply check if we have at least 10 digits
    const cleanPhone = phone.replace(/[^\d]/g, ''); // Remove all non-digits
    return cleanPhone.length >= 10;
  }

  processOnboardingResponse(message) {
    const trimmedMessage = message.trim();
    console.log('Processing onboarding message:', trimmedMessage);
    
    // Extract phone number from the message - look for any sequence of 10+ digits
    const phoneRegex = /\d{10,}/;
    const phoneMatch = trimmedMessage.match(phoneRegex);
    console.log('Phone match found:', phoneMatch);
    
    // Also try to match common phone formats
    if (!phoneMatch) {
      const digitsOnly = trimmedMessage.replace(/\D/g, '');
      console.log('Digits only from message:', digitsOnly);
      if (digitsOnly.length >= 10) {
        console.log('Found phone via digits extraction:', digitsOnly);
        const phoneCandidate = digitsOnly;
        if (this.validatePhone(phoneCandidate)) {
          this.updateUserPhone(phoneCandidate);
          console.log('Phone validated and updated via digits extraction:', phoneCandidate);
          return { valid: true, phone: phoneCandidate };
        }
      }
    }
    
    if (phoneMatch) {
      const phoneCandidate = phoneMatch[0];
      console.log('Phone candidate:', phoneCandidate);
      
      if (this.validatePhone(phoneCandidate)) {
        this.updateUserPhone(phoneCandidate);
        console.log('Phone validated and updated successfully:', phoneCandidate, 'Onboarding complete:', this.isOnboardingComplete);
        return { valid: true, phone: phoneCandidate };
      }
    }
    
    // No valid phone number found
    console.log('No valid phone number found in message:', trimmedMessage);
    return { 
      valid: false, 
      message: "Please provide a valid phone number (at least 10 digits)."
    };
  }

  async sendMessage(message) {
    try {
      // Handle initial chat initialization
      if (message === "INIT_CHAT") {
        // Don't add INIT_CHAT to conversation history, just return welcome message
        return {
          response: "Welcome! I'm here to help you with any questions. To get started, please provide your phone number.",
          extractedDetails: {},
          userPhone: this.userPhone,
          onboardingComplete: this.isOnboardingComplete
        };
      }

      // DIRECT PHONE NUMBER CHECK - bypass all other logic if phone detected
      if (!this.isOnboardingComplete) {
        const digitsOnly = message.replace(/\D/g, '');
        console.log('Checking for phone in message:', message, 'Digits found:', digitsOnly);
        
        if (digitsOnly.length >= 10) {
          console.log('Phone number detected, completing onboarding');
          this.updateUserPhone(digitsOnly);
          
          // Add user message to history
          this.conversationHistory.push({
            role: 'user',
            content: message
          });
          
          // Return the exact thank you message
          return {
            response: "Thank you for sharing! Let me know your questions - I'm here to help you.",
            extractedDetails: { valid: true, phone: digitsOnly },
            userPhone: this.userPhone,
            onboardingComplete: this.isOnboardingComplete
          };
        }
      }

      // Handle onboarding responses manually
      let extractedDetails = {};
      
      if (!this.checkOnboardingComplete()) {
        // Process the response based on what we're currently asking for
        extractedDetails = this.processOnboardingResponse(message);
        console.log('Onboarding result:', extractedDetails, 'Phone:', this.userPhone, 'Complete:', this.isOnboardingComplete);
      } else {
        // Normal mode - no extraction needed
        extractedDetails = {};
      }

      // Add user message to conversation history
      this.conversationHistory.push({
        role: 'user',
        content: message
      });

      // Create context about user phone for the AI to remember (but not always mention)
      const userContext = this.userPhone ? `phone: ${this.userPhone}` : '';

      // Determine which mode we're in AFTER processing the response
      const onboardingComplete = this.checkOnboardingComplete();
      let systemPrompt;

      if (!onboardingComplete) {
        // Onboarding mode
        systemPrompt = ONBOARDING_PROMPT;
        
        // Check if there was a validation error in the last response
        const isValidationError = extractedDetails.valid === false;

        if (isValidationError) {
          // Handle validation errors
          systemPrompt += `\n\nVALIDATION ERROR: ${extractedDetails.message} Please ask them to provide a valid phone number again.`;
        } else if (extractedDetails.valid === true) {
          // Phone number collected successfully - FORCE the exact response
          return {
            response: "Thank you for sharing! Let me know your questions - I'm here to help you.",
            extractedDetails,
            userPhone: this.userPhone,
            onboardingComplete: this.isOnboardingComplete
          };
        } else {
          // Initial request or incomplete information
          systemPrompt += `\n\nCURRENT STEP: Ask the user to provide their phone number. Say: "Welcome! I'm here to help you with any questions. To get started, please provide your phone number."`;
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
        userPhone: this.userPhone,
        onboardingComplete: this.isOnboardingComplete
      };

    } catch (error) {
      console.error('Groq API Error:', error);
      return {
        response: "I'm sorry, I'm having trouble connecting right now. Please try again in a moment.",
        extractedDetails: {},
        userPhone: this.userPhone
      };
    }
  }

  clearConversation() {
    this.conversationHistory = [];
  }

  resetUserDetails() {
    this.userPhone = null;
    this.isOnboardingComplete = false;
  }

  resetAll() {
    this.clearConversation();
    this.resetUserDetails();
  }
}

export default new GroqService();