import React, { useState, useRef, useEffect } from 'react';
import './Sidebar.css';

const Sidebar = ({ newChat, chatHistory, onLoadChat }) => {
  const [sidebarWidth, setSidebarWidth] = useState(260);
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef(null);

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isResizing) return;
      
      e.preventDefault();
      const newWidth = e.clientX;
      if (newWidth >= 200 && newWidth <= 500) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = 'default';
      document.body.style.userSelect = 'auto';
    };

    if (isResizing) {
      document.body.style.cursor = 'ew-resize';
      document.body.style.userSelect = 'none';
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'default';
      document.body.style.userSelect = 'auto';
    };
  }, [isResizing]);

  const handleMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
  };

  return (
    <div 
      className="sidebar" 
      ref={sidebarRef}
      style={{ width: `${sidebarWidth}px` }}
    >
      <div className="sidebar-header">
        <h2>AI Assistant</h2>
      </div>
      <div className="sidebar-menu">
        <button className="new-chat-btn" onClick={newChat}>+ New Chat</button>
      </div>
      <div className="sidebar-recent">
        <h3>Recent Chats</h3>
        <ul>
          {chatHistory.map((chat) => (
            <li key={chat.id} onClick={() => onLoadChat(chat)}>
              <a href="#">{chat.title}</a>
            </li>
          ))}
          {chatHistory.length === 0 && (
            <li className="no-chats">
              <span>No previous chats</span>
            </li>
          )}
        </ul>
      </div>
      <div className="sidebar-footer">
        <div className="user-profile">
          <p>Student Assistant</p>
          <p>Powered by Groq AI</p>
        </div>
      </div>
      
      <div 
        className="sidebar-resizer"
        onMouseDown={handleMouseDown}
      />
    </div>
  );
};

export default Sidebar;
