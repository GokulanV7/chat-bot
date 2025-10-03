import React, { useState } from 'react';
import './App.css';
import Sidebar from './components/Sidebar/Sidebar';
import ChatWindow from './components/ChatWindow/ChatWindow';
import groqService from './services/groqService';

function App() {
  const [chatHistory, setChatHistory] = useState([]);
  const [currentChat, setCurrentChat] = useState([]);

  const handleNewChat = () => {
    if (currentChat.length > 0) {
      // Create a title from the first user message
      const firstUserMessage = currentChat.find(msg => msg.sender === 'user');
      const chatTitle = firstUserMessage ? 
        firstUserMessage.text.substring(0, 30) + (firstUserMessage.text.length > 30 ? '...' : '') :
        'New Chat';
      
      setChatHistory([...chatHistory, {
        id: Date.now(),
        title: chatTitle,
        messages: currentChat
      }]);
    }
    setCurrentChat([]);
    // Reset everything in groq service for fresh onboarding
    groqService.resetAll();
  };

  const handleSendMessage = (message) => {
    setCurrentChat(prevChat => [...prevChat, message]);
  };

  const handleLoadChat = (chat) => {
    setCurrentChat(chat.messages);
    // Note: We don't restore groq service state here as it would be complex
    // In a production app, you might want to save and restore the full conversation context
  };

  return (
    <div className="App">
      <Sidebar
        newChat={handleNewChat}
        chatHistory={chatHistory}
        onLoadChat={handleLoadChat}
      />
      <ChatWindow
        messages={currentChat}
        onSendMessage={handleSendMessage}
      />
    </div>
  );
}

export default App;

