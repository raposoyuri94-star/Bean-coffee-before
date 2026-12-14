import { useEffect, useRef, useState } from 'react'
import { booking } from './booking'
import './WebsiteChat.css'

type Message = { role: 'user' | 'assistant'; content: string }
const greeting: Message = { role: 'assistant', content: 'Olá! Sou o assistente de IA do Bean. Posso ajudar com o menu, horários, localização e como reservar uma mesa.' }
const endpoint = import.meta.env.VITE_CHAT_API_URL || '/api/website-chat'

export default function WebsiteChat() {
  const dialog = useRef<HTMLDialogElement>(null)
  const launcher = useRef<HTMLButtonElement>(null)
  const bottom = useRef<HTMLDivElement>(null)
  const controller = useRef<AbortController | null>(null)
  const busy = useRef(false)
  const [messages, setMessages] = useState<Message[]>([greeting])
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'nearest' }) }, [messages, pending, error])
  useEffect(() => () => controller.current?.abort(), [])

  const send = async (text: string) => {
    if (!text.trim() || busy.current) return
    busy.current = true
    const next: Message[] = [...messages, { role: 'user', content: text.trim() }]
    setMessages(next)
    setDraft('')
    setPending(true)
    setError('')
    controller.current = new AbortController()
    const timeout = window.setTimeout(() => controller.current?.abort(), 35000)
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.slice(1).slice(-15) }), signal: controller.current.signal,
      })
      if (!response.ok) throw new Error(response.status === 429 ? 'Muitas mensagens. Aguarde um minuto e tente novamente.' : 'O assistente está indisponível. Tente novamente ou fale com o Bean pelo WhatsApp.')
      const data = await response.json()
      if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('Não foi possível obter uma resposta. Tente novamente.')
      setMessages([...next, { role: 'assistant', content: data.reply }])
    } catch (cause) {
      setMessages(messages)
      setDraft(text)
      setError(cause instanceof Error && cause.name !== 'AbortError' ? cause.message : 'A resposta demorou demasiado. Tente novamente.')
    } finally {
      window.clearTimeout(timeout)
      busy.current = false
      setPending(false)
    }
  }

  return <>
    <button ref={launcher} className="bean-chat-launcher" type="button" aria-haspopup="dialog"
      aria-controls="bean-chat" onClick={() => dialog.current?.showModal()}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M20 11.5a8 8 0 0 1-8 8H4v-8a8 8 0 0 1 16 0Z" /><path d="M8 10h8M8 14h5" /></svg>
      Fale com o Bean
    </button>
    <dialog id="bean-chat" ref={dialog} className="bean-chat" aria-labelledby="bean-chat-title"
      onClose={() => launcher.current?.focus({ preventScroll: true })}>
      <div className="bean-chat-heading">
        <div><h2 id="bean-chat-title">À conversa com o Bean</h2><p>Assistente de inteligência artificial</p></div>
        <button type="button" aria-label="Fechar conversa" onClick={() => dialog.current?.close()}>×</button>
      </div>
      <div className="bean-chat-messages" role="log" aria-label="Mensagens" aria-live="polite" aria-relevant="additions" aria-busy={pending}>
        {messages.map((message, index) => <div key={index} className={`bean-chat-message ${message.role}`}>
          <span>{message.role === 'user' ? 'Você' : 'Bean IA'}</span><p>{message.content}</p>
        </div>)}
        {pending && <p role="status">A preparar a resposta…</p>}
        {error && <p className="bean-chat-error" role="alert">{error}</p>}
        <div ref={bottom} />
      </div>
      {messages.length === 1 && <div className="bean-chat-suggestions">
        {['Qual é o horário?', 'O que há no menu?', 'Como posso reservar?'].map(text => <button key={text} type="button" disabled={pending} onClick={() => void send(text)}>{text}</button>)}
      </div>}
      <div className="bean-chat-links">
        <a href={import.meta.env.BASE_URL + '#menu'} onClick={() => dialog.current?.close()}>Ver menu</a>
        {booking && <a href={booking.page}>Reservar mesa</a>}
      </div>
      <form className="bean-chat-form" onSubmit={event => { event.preventDefault(); void send(draft) }}>
        <label htmlFor="bean-chat-input">A sua mensagem</label>
        <div><input id="bean-chat-input" value={draft} onChange={event => setDraft(event.target.value)}
          placeholder="Como podemos ajudar?" maxLength={1000} required autoComplete="off" disabled={pending} />
          <button type="submit" disabled={pending || !draft.trim()}>Enviar</button></div>
        <small>As mensagens são enviadas à OpenAI. Evite partilhar dados sensíveis. Confirme informações importantes com a equipa.</small>
      </form>
    </dialog>
  </>
}
