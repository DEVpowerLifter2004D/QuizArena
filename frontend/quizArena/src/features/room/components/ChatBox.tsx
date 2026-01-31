// src/features/room/components/ChatBox.tsx
import React, { useState, useRef, useEffect } from 'react';
import { Send } from 'lucide-react';
import styles from '../../../styles/room.module.scss';

interface Message {
  userId: number;
  username: string;
  message: string;
  timestamp: string;
}

interface ChatBoxProps {
  messages: Message[];
  onSendMessage: (message: string) => void;
  roomCode: string;
}

const ChatBox: React.FC<ChatBoxProps> = ({ messages, onSendMessage }) => {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const shouldScrollRef = useRef(true); // 🔥 TRACKING NẾU NÊN SCROLL

  // 🔥 SCROLL XUỐNG CUỐI
  const scrollToBottom = (behavior: 'smooth' | 'auto' = 'smooth') => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  // 🔥 KIỂM TRA NẾU USER Ở GẦN CUỐI
  const checkIfNearBottom = () => {
    if (!messagesContainerRef.current) return false;
    
    const container = messagesContainerRef.current;
    const threshold = 100; // 100px từ đáy
    const isNearBottom = 
      container.scrollHeight - container.scrollTop - container.clientHeight < threshold;
    
    return isNearBottom;
  };

  // 🔥 XỬ LÝ KHI MESSAGES THAY ĐỔI
  useEffect(() => {
    // Nếu shouldScrollRef = true (do user vừa gửi tin nhắn)
    // hoặc user đang ở gần cuối → scroll xuống
    if (shouldScrollRef.current || checkIfNearBottom()) {
      scrollToBottom('smooth');
    }
    
    // Reset flag sau khi scroll
    shouldScrollRef.current = false;
  }, [messages]);

  // 🔥 XỬ LÝ KHI GỬI TIN NHẮN
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!input.trim()) return;
    
    // 🔥 SET FLAG ĐỂ BẮT BUỘC SCROLL XUỐNG
    shouldScrollRef.current = true;
    
    onSendMessage(input.trim());
    setInput('');
    
    // 🔥 FOCUS LẠI INPUT VÀ SCROLL NGAY LẬP TỨC
    setTimeout(() => {
      inputRef.current?.focus();
      scrollToBottom('auto'); // Scroll nhanh không cần animation
    }, 0);
  };

  return (
    <div className={styles.chatBox}>
      <div className={styles.chatHeader}>
        <h3>CHAT</h3>
      </div>

      <div className={styles.chatMessages} ref={messagesContainerRef}>
        {messages.length === 0 ? (
          <div className={styles.emptyChat}>
            <p>No messages yet. Say hi! 👋</p>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div key={index} className={styles.message}>
              <div className={styles.messageHeader}>
                <span className={styles.username}>{msg.username}</span>
                <span className={styles.timestamp}>
                  {new Date(msg.timestamp).toLocaleTimeString('en-US', { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                  })}
                </span>
              </div>
              <div className={styles.messageText}>{msg.message}</div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <form className={styles.chatInput} onSubmit={handleSubmit}>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          maxLength={200}
          autoComplete="off"
        />
        <button type="submit" disabled={!input.trim()}>
          <Send size={18} />
        </button>
      </form>
    </div>
  );
};

export default ChatBox;