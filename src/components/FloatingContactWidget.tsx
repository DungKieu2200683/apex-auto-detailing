import { useMemo, useState } from 'react';
import { brandConfig } from '../lib/brandConfig';
import { trackEvent } from '../lib/analytics';

type ChatMessage = { from: 'bot' | 'user'; text: string };

const quickQuestions = ['PPF có phù hợp xe tôi?', 'Ceramic giá bao nhiêu?', 'Đặt lịch như thế nào?'];

function answerFor(question: string) {
  const q = question.toLowerCase();
  if (q.includes('ppf')) return 'PPF phù hợp khi bạn ưu tiên chống xước đá văng và va quệt nhẹ. APEX sẽ kiểm tra dòng xe, vị trí cần bảo vệ để tư vấn gói phù hợp.';
  if (q.includes('ceramic') || q.includes('giá')) return 'Gói Ceramic tham khảo tại APEX từ 2.900.000đ. Chi phí chính xác sẽ được báo minh bạch sau khi kiểm tra tình trạng sơn và dòng xe.';
  if (q.includes('đặt') || q.includes('lịch')) return 'Bạn có thể để lại thông tin ở form Đặt lịch; đội ngũ sẽ xác nhận khung giờ sớm nhất. Hoặc gọi trực tiếp 0909 888 168.';
  return 'Cảm ơn bạn. Để nhận tư vấn chính xác cho xe của mình, bạn có thể để lại yêu cầu đặt lịch hoặc gọi APEX qua 0909 888 168.';
}

export default function FloatingContactWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([{ from: 'bot', text: 'Chào bạn, APEX có thể hỗ trợ tư vấn PPF, Ceramic và chăm sóc xe. Bạn đang quan tâm dịch vụ nào?' }]);
  const canSend = useMemo(() => input.trim().length > 0, [input]);

  const ask = (question: string) => {
    const clean = question.trim();
    if (!clean) return;
    setMessages((current) => [...current, { from: 'user', text: clean }, { from: 'bot', text: answerFor(clean) }]);
    setInput('');
    trackEvent('chatbot_question', { question: clean.slice(0, 80) });
  };

  return <aside className={`apex-chat ${open ? 'is-open' : ''}`} aria-label="Trợ lý tư vấn APEX">
    {open && <section className="apex-chat__panel" aria-live="polite">
      <header className="apex-chat__header"><div><span className="apex-chat__status" /> <strong>Trợ lý APEX</strong><small>Thường phản hồi trong giờ làm việc</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Đóng cửa sổ chat">×</button></header>
      <div className="apex-chat__messages">
        {messages.map((message, index) => <p className={`apex-chat__message apex-chat__message--${message.from}`} key={`${message.from}-${index}`}>{message.text}</p>)}
      </div>
      <div className="apex-chat__quick" aria-label="Câu hỏi nhanh">
        {quickQuestions.map((question) => <button type="button" key={question} onClick={() => ask(question)}>{question}</button>)}
      </div>
      <form className="apex-chat__form" onSubmit={(event) => { event.preventDefault(); ask(input); }}>
        <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Nhập câu hỏi của bạn..." aria-label="Câu hỏi" />
        <button type="submit" disabled={!canSend} aria-label="Gửi câu hỏi">➜</button>
      </form>
      <div className="apex-chat__actions"><a href="#dat-lich" onClick={() => setOpen(false)}>Đặt lịch tư vấn</a><a href={brandConfig.phoneHref}>Gọi 0909 888 168</a></div>
    </section>}
    <button className="apex-chat__launcher" type="button" onClick={() => { setOpen((value) => !value); trackEvent('chatbot_toggle', { open: !open }); }} aria-expanded={open}>
      <span className="apex-chat__launcher-icon">{open ? '×' : '✦'}</span><span>{open ? 'Đóng' : 'Chat tư vấn'}</span>
    </button>
  </aside>;
}
