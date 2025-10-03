import React, { useState, useEffect } from 'react';
import './ChatWindow.css';
import groqService from '../../services/groqService';

const ChatWindow = ({ messages, onSendMessage }) => {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);

  useEffect(() => {
    // Initialize the chat with AI service but don't send duplicate welcome message
    if (messages.length === 0 && !hasInitialized) {
      // Let the AI service handle the welcome message through its first response
      setHasInitialized(true);
      // Send an initial empty/system message to trigger the AI's welcome
      const initMessage = async () => {
        try {
          const result = await groqService.sendMessage("INIT_CHAT");
          const botMessage = {
            text: result.response,
            sender: 'bot'
          };
          onSendMessage(botMessage);
        } catch (error) {
          // Fallback welcome message if AI service fails
          const welcomeMessage = {
            text: "Hi! I'm your AI assistant. What's your name?",
            sender: 'bot'
          };
          onSendMessage(welcomeMessage);
        }
      };
      initMessage();
    }
  }, [messages.length, onSendMessage, hasInitialized]);

  const handleSend = async () => {
    if (input.trim() && !isLoading) {
      const userMessage = { text: input, sender: 'user' };
      onSendMessage(userMessage);
      setInput('');
      setIsLoading(true);

      try {
        const result = await groqService.sendMessage(input);

        const botMessage = {
          text: result.response,
          sender: 'bot'
        };
        onSendMessage(botMessage);
      } catch (error) {
        console.error('Error sending message:', error);
        const errorMessage = {
          text: "I'm sorry, I encountered an error. Please try again.",
          sender: 'bot'
        };
        onSendMessage(errorMessage);
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="chat-window">
      <div className="chat-header">
        <h1>Hi, students</h1>
        <h2>What can I help you with?</h2>
      </div>
      <div className="messages">
        {messages.map((msg, index) => (
          <div key={index} className={`message ${msg.sender}`}>
            {msg.sender === 'bot' ? (
              <div 
                className="formatted-message"
                dangerouslySetInnerHTML={{ 
                  __html: msg.text
                    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
                    .replace(/\*([^*]+)\*/g, '<strong>$1</strong>')
                    .replace(/\+ /g, '<br/>• ')
                    .replace(/\n/g, '<br/>')
                }}
              />
            ) : (
              msg.text
            )}
          </div>
        ))}
      </div>
      <div className="chat-input">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && !isLoading && handleSend()}
          placeholder={isLoading ? "AI is thinking..." : "Ask a question or share your details..."}
          disabled={isLoading}
        />
        <button onClick={handleSend} disabled={isLoading}>
          {isLoading ? (
            <div className="loading-spinner"></div>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
          )}
        </button>
      </div>
    </div>
  );
};

export default ChatWindow;

