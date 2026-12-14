import React, { useState, useRef, useEffect } from 'react';
import { Send, MessageSquare, Check, CheckCheck, Clock, Menu, ArrowLeft, Pencil, Trash2, Save, X } from 'lucide-react';
import { useCMS } from '../../context/CMSContext';

export const MessagingCenter: React.FC = () => {
  const { currentUser, shepherds, visibleMessages, sendMessage, updateMessage, deleteMessage, markMessageRead } = useCMS();
  const isPastor = currentUser.role === 'pastor';

  // For pastor: list of all shepherd conversations. For shepherd: only Pastor conversation.
  type Conversation = { id: string; name: string; role: string; cell?: string };
  const conversations: Conversation[] = isPastor
    ? shepherds.map((s) => ({ id: s.id, name: s.name, role: 'Shepherd', cell: s.cell }))
    : [{ id: 'USR-PASTOR-01', name: 'Senior Pastor', role: 'Pastor / Admin' }];

  const [selectedConvId, setSelectedConvId] = useState<string>('');
  const [draftText, setDraftText] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showConversationList, setShowConversationList] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Auto-select the first conversation once shepherds/conversations load.
  // shepherds arrive asynchronously, so the initial state is empty; without this
  // the user sees "select a recipient" even though a conversation is displayed.
  useEffect(() => {
    if (!selectedConvId && conversations.length > 0) {
      setSelectedConvId(conversations[0].id);
      if (typeof window !== 'undefined' && window.innerWidth < 768) {
        setShowConversationList(false);
      }
    }
    if (conversations.length === 0 && typeof window !== 'undefined' && window.innerWidth < 768) {
      setShowConversationList(true);
    }
  }, [conversations.length, selectedConvId]);

  const selectedConv = conversations.find((c) => c.id === selectedConvId);

  // Messages relevant to this conversation thread
  const threadMessages = visibleMessages.filter((m) => {
    if (isPastor) {
      return (
        (m.senderId === selectedConvId && m.recipientId === currentUser.id) ||
        (m.senderId === currentUser.id && m.recipientId === selectedConvId)
      );
    }
    // Shepherd: everything visible is their own conversation with pastor
    return true;
  });

  // Auto-scroll to latest message
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length, selectedConvId]);

  // Mark unread messages as read when thread is viewed
  useEffect(() => {
    threadMessages.forEach((m) => {
      if (!m.read && m.recipientId === currentUser.id) {
        markMessageRead(m.id);
      }
    });
  }, [selectedConvId, threadMessages.length]);

  const handleSend = async () => {
    const text = draftText.trim();
    if (!selectedConvId || !text || text.length > 5000) return;

    setIsSending(true);

    try {
      const res = await sendMessage(selectedConvId, text);
      if (res.success) {
        setDraftText('');
      } else console.error('[MessagingCenter] Message was not sent:', res.error);
    } catch (err) {
      console.error('[MessagingCenter] Message was not sent:', err);
    } finally {
      setIsSending(false);
    }
  };

  const handleSaveEdit = async (messageId: string) => {
    try {
      const result = await updateMessage(messageId, editingText);
      if (result.success) setEditingMessageId(null);
      else console.error('[MessagingCenter] Message edit failed:', result.error);
    } catch (error) {
      console.error('[MessagingCenter] Message edit failed:', error);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (!window.confirm('Delete this message for everyone in the conversation?')) return;
    try {
      const result = await deleteMessage(messageId);
      if (result.success) setEditingMessageId(null);
      else console.error('[MessagingCenter] Message deletion failed:', result.error);
    } catch (error) {
      console.error('[MessagingCenter] Message deletion failed:', error);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Unread count per shepherd (for pastor view badge)
  const unreadCount = (convId: string) =>
    visibleMessages.filter(
      (m) => m.senderId === convId && m.recipientId === currentUser.id && !m.read
    ).length;

  const filteredConvs = conversations.filter((c) =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="relative flex h-full min-h-0 w-full overflow-hidden">
      {/* ======== LEFT SIDEBAR — Conversation List ======== */}
      {showConversationList && (
        <button
          type="button"
          aria-label="Close conversation list"
          onClick={() => setShowConversationList(false)}
          className="fixed inset-0 z-40 bg-[#2D3A2E]/60 md:hidden"
        />
      )}
      <div className={`${showConversationList ? 'fixed inset-y-16 left-0 z-50 flex' : 'hidden'} md:relative md:inset-auto md:z-auto md:flex w-[85vw] md:w-72 shrink-0 bg-[#2D3A2E] flex-col  border-[#2D3A2E]`}>
        {/* Header */}
        <div className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#F7F5F0]">
                {isPastor ? 'Shepherd Messages' : 'My Messages'}
              </h2>
              <p className="text-xs text-[#F7F5F0]/78 mt-0.5">
                {isPastor
                  ? 'Direct shepherd messages'
                  : 'Direct messages with the Senior Pastor'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowConversationList(false)}
              className="md:hidden p-2 text-[#F7F5F0]/78"
              aria-label="Close conversations"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search (pastor only) */}
        {isPastor && (
          <div className="p-3">
            <div className="relative">
              <input
                type="text"
                placeholder="Search shepherds..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-3 py-2 bg-[#2D3A2E] text-xs text-[#F7F5F0]/78 placeholder-[#F7F5F0]/78 outline-none focus:ring-2 focus:ring-[#C27803]"
              />
            </div>
          </div>
        )}

        {/* Conversation Entries */}
        <div className="flex-1 overflow-y-auto py-2">
          {filteredConvs.map((conv) => {
            const unread = unreadCount(conv.id);
            const lastMsg = [...visibleMessages]
              .reverse()
              .find(
                (m) =>
                  (m.senderId === conv.id && m.recipientId === currentUser.id) ||
                  (m.senderId === currentUser.id && m.recipientId === conv.id) ||
                  (!isPastor)
              );
            const isSelected = selectedConvId === conv.id;

            return (
              <button
                key={conv.id}
                onClick={() => {
                  setSelectedConvId(conv.id);
                  setShowConversationList(false);
                }}
                className={`w-full text-left px-4 py-3   transition-colors ${
                  isSelected
                    ? 'bg-[#2D3A2E]'
                    : 'hover:bg-[#2D3A2E]'
                }`}
              >
                {/* Avatar + Name row */}
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-[#2D3A2E] flex items-center justify-center shrink-0">
                    <span className="text-xs font-bold text-[#C27803]">
                      {conv.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-semibold truncate ${isSelected ? 'text-[#F7F5F0]' : 'text-[#F7F5F0]/78'}`}>
                        {conv.name}
                      </span>
                      {unread > 0 && (
                        <span className="ml-2 shrink-0 w-4 h-4 bg-[#C27803] text-[#F7F5F0] text-[9px] font-bold flex items-center justify-center">
                          {unread}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-[#F7F5F0]/78 truncate mt-0.5">
                      {conv.cell || conv.role}
                    </p>
                    {lastMsg && (
                      <p className="text-[10px] text-[#F7F5F0]/78 truncate mt-0.5 italic">
                        {lastMsg.content.slice(0, 40)}
                        {lastMsg.content.length > 40 ? '…' : ''}
                      </p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ======== RIGHT PANEL — Chat Thread ======== */}
      <div className={`${showConversationList ? 'hidden md:flex' : 'flex'} flex-1 flex-col bg-[#2D3A2E] min-w-0 h-full`}>
        {selectedConv ? (
          <>
            {/* Thread Header */}
            <div className="px-3 sm:px-6 py-3 sm:py-4 flex items-center gap-3 bg-[#2D3A2E] shrink-0">
              <button
                type="button"
                onClick={() => setShowConversationList(true)}
                className="md:hidden p-2 text-[#F7F5F0]/78"
                aria-label="Open conversations"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="w-9 h-9 bg-[#2D3A2E] flex items-center justify-center shrink-0">
                <span className="text-xs font-bold text-[#C27803]">
                  {selectedConv.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                </span>
              </div>
              <div>
                <p className="text-sm font-bold text-[#F7F5F0]">{selectedConv.name}</p>
                <p className="text-xs text-[#F7F5F0]/78">{selectedConv.cell || selectedConv.role}</p>
              </div>
              <div className="ml-auto flex items-center gap-1.5">
                <div className="w-2 h-2 bg-[#C27803]" />
                <span className="text-xs text-[#F7F5F0]/78">Private channel</span>
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-3 sm:py-4 space-y-4">
              {threadMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <MessageSquare className="w-10 h-10 text-[#F7F5F0]/78 mb-3" />
                  <p className="text-[#F7F5F0]/78 text-sm font-medium">No data recorded yet</p>
                </div>
              ) : (
                threadMessages.map((msg) => {
                  const isOwn = msg.senderId === currentUser.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isOwn ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                      {/* Avatar */}
                      <div className={`w-8 h-8  flex items-center justify-center shrink-0 text-[10px] font-bold  ${
                        isOwn
                          ? 'bg-[#2D3A2E]  text-[#C27803]'
                          : 'bg-[#2D3A2E]  text-[#F7F5F0]/78'
                      }`}>
                        {msg.senderName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                      </div>

                      {/* Bubble */}
                      <div className={`max-w-[82%] sm:max-w-[70%] ${isOwn ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                        {editingMessageId === msg.id ? (
                          <div className="w-full space-y-2">
                            <textarea
                              autoFocus
                              maxLength={5000}
                              value={editingText}
                              onChange={(event) => setEditingText(event.target.value)}
                              aria-label="Edit message"
                              className="w-full resize-y rounded-xl  border-white/20 bg-[#364537] px-3 py-2 text-xs leading-relaxed text-[#F7F5F0] focus:border-[#C27803] focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                              <button type="button" onClick={() => setEditingMessageId(null)} className="flex items-center gap-1 rounded-lg  border-white/10 px-2.5 py-1.5 text-[10px] text-[#F7F5F0]/78 hover:text-[#F7F5F0]">
                                <X className="h-3 w-3" /> Cancel
                              </button>
                              <button type="button" onClick={() => void handleSaveEdit(msg.id)} disabled={!editingText.trim()} className="flex items-center gap-1 rounded-lg  border-[#C27803] bg-[#C27803] px-2.5 py-1.5 text-[10px] font-semibold text-[#F7F5F0] disabled:opacity-50">
                                <Save className="h-3 w-3" /> Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className={`px-4 py-2.5 text-xs leading-relaxed ${
                            isOwn
                              ? 'bg-[#C27803] text-[#F7F5F0] font-medium'
                              : 'bg-[#2D3A2E] text-[#F7F5F0]/78'
                          }`}>
                            {msg.content}
                          </div>
                        )}
                        {isOwn && editingMessageId !== msg.id && (
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={() => { setEditingMessageId(msg.id); setEditingText(msg.content); }} aria-label="Edit message" title="Edit message" className="rounded-md  border-white/10 p-1 text-[#F7F5F0]/78 hover:text-[#F7F5F0]">
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button type="button" onClick={() => void handleDelete(msg.id)} aria-label="Delete message" title="Delete message" className="rounded-md  border-white/10 p-1 text-[#F7F5F0]/78 hover:border-[#F7F5F0]/20 hover:text-[#F7F5F0]">
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                        <div className={`flex items-center gap-1.5 ${isOwn ? 'flex-row-reverse' : ''}`}>
                          <Clock className="w-2.5 h-2.5 text-[#F7F5F0]/78" />
                          <span className="text-[10px] text-[#F7F5F0]/78">{msg.timestamp}</span>
                          {isOwn && (msg.read
                            ? <CheckCheck aria-label="Read" className="w-3 h-3 text-[#C27803]" />
                            : <Check aria-label="Sent" className="w-3 h-3 text-[#C27803]" />)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Message Input */}
            <div className="px-3 sm:px-6 py-3 sm:py-4 bg-[#2D3A2E] shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-end gap-2 sm:gap-3">
                <textarea
                  rows={2}
                  maxLength={5000}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    isPastor
                      ? `Message ${selectedConv.name}…`
                      : 'Send a message to the Senior Pastor…'
                  }
                  className="min-h-12 max-h-32 flex-1 resize-none bg-[#2D3A2E] px-3 sm:px-4 py-3 text-sm sm:text-xs text-[#F7F5F0]/78 placeholder-[#F7F5F0]/78 outline-none focus:ring-2 focus:ring-[#C27803] leading-relaxed"
                />
                <button
                  onClick={handleSend}
                  disabled={!draftText.trim() || isSending}
                  className="shrink-0 w-10 h-10 bg-[#C27803] hover:bg-[#C27803] disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center cursor-pointer"
                >
                  <Send className="w-4 h-4 text-[#F7F5F0]" />
                </button>
              </div>
              <p className="text-[10px] text-[#F7F5F0]/78 mt-2">
                Press Enter to send · Shift+Enter for new line ·{' '}
                {isPastor
                  ? 'Only you and this shepherd see this conversation'
                  : 'Only you and the Senior Pastor see this conversation'}
              </p>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <MessageSquare className="w-12 h-12 text-[#F7F5F0]/78 mx-auto mb-3" />
              <p className="text-[#F7F5F0]/78 text-sm">Select a conversation</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};



