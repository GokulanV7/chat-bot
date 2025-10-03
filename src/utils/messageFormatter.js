import React from 'react';

// Message formatting utility
export const formatMessage = (text) => {
  if (!text) return text;

  // Process the text for better formatting
  let formattedText = text
    // Handle double asterisks for section headers (Week titles, etc.)
    .replace(/\*\*([^*]+)\*\*/g, '<h3>$1</h3>')
    // Handle single asterisks for emphasis (simple approach)
    .replace(/\*([^*]+)\*/g, '<strong>$1</strong>')
    // Add proper spacing and line breaks for list items that start with +
    .replace(/\+ ([^\n\r]+)/g, '\n<li>$1</li>')
    // Add spacing after colons
    .replace(/:\s*/g, ': ')
    // Add spacing after periods
    .replace(/\.\s+/g, '. ')
    // Clean up excessive whitespace but keep line breaks
    .replace(/ {2,}/g, ' ')
    .trim();

  return formattedText;
};

export const renderFormattedMessage = (text) => {
  const formatted = formatMessage(text);
  
  // Simple approach: split by double line breaks for paragraphs
  const paragraphs = formatted.split('\n\n').filter(p => p.trim());
  
  return paragraphs.map((paragraph, index) => {
    const trimmedParagraph = paragraph.trim();
    
    // Check for headers (h3 tags)
    if (trimmedParagraph.includes('<h3>')) {
      return (
        <div key={`header-${index}`} className="message-header">
          <span dangerouslySetInnerHTML={{ __html: trimmedParagraph }} />
        </div>
      );
    }
    
    // Check for list items
    if (trimmedParagraph.includes('<li>')) {
      const matches = trimmedParagraph.match(/<li>([^<]+)<\/li>/g) || [];
      return (
        <div key={`list-${index}`} className="message-list">
          {matches.map((match, listIndex) => {
            const content = match.replace(/<\/?li>/g, '');
            return (
              <div key={`item-${listIndex}`} className="message-bullet">
                • {content}
              </div>
            );
          })}
        </div>
      );
    }
    
    // Regular paragraph
    return (
      <div key={`para-${index}`} className="message-paragraph">
        <span dangerouslySetInnerHTML={{ __html: trimmedParagraph }} />
      </div>
    );
  });
};