import { useEffect, useMemo, useState } from 'react'
import { PEOPLE, pickPicks } from './data/people.js'
import { copy } from './lib/i18n.js'
import {
  draftIntro,
  getStep,
  inferOnline,
  mcHint,
  parseAge,
  promptFor,
  stepCount,
  suggestReply,
  writeCard,
} from './lib/mc.js'
import { emptyState, loadState, remainingIntros, saveState, todayKey } from './lib/store.js'

const COLORS = ['#7af0dc', '#ff9bb8', '#e7c27a', '#9bb7ff', '#f0a07a', '#c5f27a', '#d7a8ff', '#8be0ff']

function avatarColor(id) {
  let hash = 0
  for (const char of id) hash = (hash + char.charCodeAt(0) * 17) % COLORS.length
  return COLORS[hash]
}

function Avatar({ id, name, large }) {
  return (
    <div className={`avatar${large ? ' lg' : ''}`} style={{ background: avatarColor(id || name) }}>
      {(name || '?').slice(0, 1)}
    </div>
  )
}

function useAppState() {
  const [state, setState] = useState(() => loadState())

  useEffect(() => {
    saveState(state)
  }, [state])

  const update = (patch) => setState((current) => ({ ...current, ...patch }))

  return [state, update, setState]
}

export default function App() {
  const [state, update, setState] = useAppState()
  const [screen, setScreen] = useState(() => {
    if (!state.ageConfirmed) return 'gate'
    if (!state.card) return 'onboarding'
    return 'table'
  })
  const [personId, setPersonId] = useState(null)
  const [chatId, setChatId] = useState(null)

  const lang = state.lang
  const text = copy[lang]
  const visiblePeople = PEOPLE.filter((person) => !state.reported.includes(person.id))
  const picks = useMemo(() => pickPicks(visiblePeople, state.user), [visiblePeople, state.user])
  const left = remainingIntros(state)

  function openPerson(id) {
    setPersonId(id)
    setScreen('person')
  }

  function openChat(id) {
    setChatId(id)
    setScreen('chat')
  }

  return (
    <div className="stage">
      <div className="phone">
        {screen === 'gate' && <Gate state={state} text={text} update={update} setScreen={setScreen} />}
        {screen === 'onboarding' && (
          <Onboarding text={text} lang={lang} update={update} setScreen={setScreen} />
        )}
        {screen === 'review' && (
          <Review state={state} text={text} update={update} setScreen={setScreen} />
        )}
        {screen === 'table' && (
          <Table
            text={text}
            lang={lang}
            people={visiblePeople}
            picks={picks}
            left={left}
            intros={state.intros}
            onOpen={openPerson}
            onLang={() => update({ lang: lang === 'ru' ? 'en' : 'ru' })}
          />
        )}
        {screen === 'person' && (
          <Person
            text={text}
            lang={lang}
            person={visiblePeople.find((item) => item.id === personId)}
            user={state.user}
            intro={state.intros.find((item) => item.personId === personId)}
            left={left}
            onBack={() => setScreen('table')}
            onIntro={(message) => {
              const person = PEOPLE.find((item) => item.id === personId)
              const matched = person.acceptsInstantly
              const day = todayKey()
              const introsToday = state.introDay === day ? state.introsToday + 1 : 1
              const intro = {
                personId,
                message,
                status: matched ? 'matched' : 'pending',
                createdAt: Date.now(),
              }
              const chats = { ...state.chats }
              if (matched) {
                chats[personId] = {
                  messages: [
                    { from: 'mc', text: person.opener[lang], at: Date.now() },
                    { from: 'me', text: message, at: Date.now() + 1 },
                    { from: 'them', text: person.replies[lang][0], at: Date.now() + 2 },
                  ],
                }
              }
              update({
                intros: [...state.intros.filter((item) => item.personId !== personId), intro],
                chats,
                introDay: day,
                introsToday,
              })
            }}
            onChat={() => openChat(personId)}
            onReport={() => {
              update({ reported: [...state.reported, personId] })
              setScreen('table')
            }}
          />
        )}
        {screen === 'chats' && (
          <Chats
            text={text}
            lang={lang}
            intros={state.intros}
            chats={state.chats}
            onOpen={openChat}
          />
        )}
        {screen === 'chat' && (
          <Chat
            text={text}
            lang={lang}
            person={PEOPLE.find((item) => item.id === chatId)}
            thread={state.chats[chatId]}
            intro={state.intros.find((item) => item.personId === chatId)}
            onBack={() => setScreen('chats')}
            onSend={(message) => {
              const person = PEOPLE.find((item) => item.id === chatId)
              const current = state.chats[chatId] || { messages: [] }
              const reply = person.replies[lang][current.messages.filter((item) => item.from === 'them').length % person.replies[lang].length]
              update({
                chats: {
                  ...state.chats,
                  [chatId]: {
                    messages: [
                      ...current.messages,
                      { from: 'me', text: message, at: Date.now() },
                      { from: 'them', text: reply, at: Date.now() + 1 },
                    ],
                  },
                },
              })
            }}
          />
        )}
        {screen === 'me' && (
          <Me
            state={state}
            text={text}
            onLang={() => update({ lang: lang === 'ru' ? 'en' : 'ru' })}
            onReset={() => {
              setState({ ...emptyState, lang: state.lang })
              setScreen('gate')
            }}
          />
        )}

        {['table', 'chats', 'me'].includes(screen) && (
          <nav className="nav">
            <button className={screen === 'table' ? 'active' : ''} onClick={() => setScreen('table')}>
              {text.table}
            </button>
            <button className={screen === 'chats' ? 'active' : ''} onClick={() => setScreen('chats')}>
              {text.chats}
            </button>
            <button className={screen === 'me' ? 'active' : ''} onClick={() => setScreen('me')}>
              {text.me}
            </button>
          </nav>
        )}
      </div>
    </div>
  )
}

function Gate({ state, text, update, setScreen }) {
  if (state.tooYoung) {
    return (
      <div className="scroll tight stack">
        <div className="hero-mark">✕</div>
        <h1>{text.tooYoung}</h1>
      </div>
    )
  }

  return (
    <div className="scroll tight">
      <div className="topbar">
        <div className="brand">
          <b>{text.brand}</b>
          <span>{text.host}</span>
        </div>
        <button className="lang" onClick={() => update({ lang: state.lang === 'ru' ? 'en' : 'ru' })}>
          {text.lang}
        </button>
      </div>
      <div className="hero-mark">♥</div>
      <p className="eyebrow">{text.host}</p>
      <h1>{text.tagline}</h1>
      <p>{text.sub}</p>
      <div className="card" style={{ margin: '22px 0' }}>
        <strong>{text.ageTitle}</strong>
        <p style={{ margin: '8px 0 0' }}>{text.ageBody}</p>
      </div>
      <div className="stack">
        <button
          className="btn pink"
          onClick={() => {
            update({ ageConfirmed: true })
            setScreen('onboarding')
          }}
        >
          {text.ageConfirm}
        </button>
        <button className="btn secondary" onClick={() => update({ tooYoung: true })}>
          {text.ageLeave}
        </button>
      </div>
      <p>{text.startHint}</p>
    </div>
  )
}

function Onboarding({ text, lang, update, setScreen }) {
  const [stepIndex, setStepIndex] = useState(0)
  const [draft, setDraft] = useState({
    name: '',
    age: '',
    gender: '',
    seeking: '',
    city: '',
    missed: '',
    dealbreaker: '',
    onlineOk: true,
  })
  const [messages, setMessages] = useState(() => [
    { from: 'mc', text: promptFor(getStep(0), lang, draft) },
  ])
  const [input, setInput] = useState('')
  const step = getStep(stepIndex)

  function commit(value, fieldValue) {
    const nextDraft = { ...draft }
    if (step.field === 'age') {
      const age = parseAge(value)
      if (!age || age < 18 || age > 99) {
        setMessages((current) => [
          ...current,
          { from: 'me', text: value },
          {
            from: 'mc',
            text:
              lang === 'ru'
                ? 'Стол только для взрослых. Если тебе есть 18 — напиши возраст цифрой.'
                : 'This table is for adults. If you are 18+, type your age as a number.',
          },
        ])
        setInput('')
        return
      }
      nextDraft.age = age
    } else if (step.field === 'city') {
      nextDraft.city = value
      nextDraft.onlineOk = inferOnline(value) || value.includes(',')
    } else if (step.field === 'gender') {
      const raw = fieldValue || value
      nextDraft.gender = /woman|жен/i.test(raw) ? 'woman' : 'man'
    } else if (step.field === 'seeking') {
      const raw = fieldValue || value
      nextDraft.seeking = /everyone|любой|не важно|anyone/i.test(raw)
        ? 'everyone'
        : /women|жен/i.test(raw)
          ? 'women'
          : 'men'
    } else {
      nextDraft[step.field] = fieldValue || value
    }

    const nextMessages = [...messages, { from: 'me', text: value }]
    const nextIndex = stepIndex + 1
    setDraft(nextDraft)
    setInput('')

    if (nextIndex >= stepCount()) {
      const user = nextDraft
      const card = writeCard(user, lang)
      update({ user, card })
      setMessages([
        ...nextMessages,
        {
          from: 'mc',
          text:
            lang === 'ru'
              ? 'Хватит. Я собрала карточку. Посмотри — и я посажу тебя за стол.'
              : 'Enough. I wrote your card. Look it over — then I will seat you.',
        },
      ])
      setTimeout(() => setScreen('review'), 700)
      return
    }

    setStepIndex(nextIndex)
    setMessages([...nextMessages, { from: 'mc', text: promptFor(getStep(nextIndex), lang, nextDraft) }])
  }

  return (
    <>
      <div className="scroll">
        <div className="topbar">
          <div className="brand">
            <b>{text.host}</b>
            <span>
              {stepIndex + 1} / {stepCount()}
            </span>
          </div>
        </div>
        <div className="chat">
          {messages.map((message, index) => (
            <div key={index} className={`bubble ${message.from}`}>
              {message.from === 'mc' && <div className="who">{text.mc}</div>}
              {message.text}
            </div>
          ))}
        </div>
        {step?.chips && (
          <div className="chips" style={{ marginTop: 16 }}>
            {step.chips.map((chip) => (
              <button key={chip.value} className="chip" onClick={() => commit(chip.label[lang], chip.value)}>
                {chip.label[lang]}
              </button>
            ))}
          </div>
        )}
      </div>
      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault()
          if (!input.trim()) return
          commit(input.trim())
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={text.placeholder}
        />
        <button className="btn teal" type="submit">
          {text.send}
        </button>
      </form>
    </>
  )
}

function Review({ state, text, update, setScreen }) {
  const [card, setCard] = useState(state.card || { headline: '', about: '', looking: '' })

  return (
    <div className="scroll tight stack">
      <p className="eyebrow">{text.host}</p>
      <h2>{text.reviewTitle}</h2>
      <p>{text.reviewBody}</p>
      <label className="muted">{text.headline}</label>
      <input className="field" value={card.headline} onChange={(event) => setCard({ ...card, headline: event.target.value })} />
      <label className="muted">{text.about}</label>
      <textarea className="field" value={card.about} onChange={(event) => setCard({ ...card, about: event.target.value })} />
      <label className="muted">{text.looking}</label>
      <textarea className="field" value={card.looking} onChange={(event) => setCard({ ...card, looking: event.target.value })} />
      <button
        className="btn pink"
        onClick={() => {
          update({ card })
          setScreen('table')
        }}
      >
        {text.saveCard}
      </button>
    </div>
  )
}

function Table({ text, lang, people, picks, left, intros, onOpen, onLang }) {
  const seated = [...people].sort((a, b) => Number(picks.includes(b.id)) - Number(picks.includes(a.id)))

  return (
    <div className="scroll">
      <div className="topbar">
        <div className="brand">
          <h2>{text.tableTitle}</h2>
          <span>{text.left(left)}</span>
        </div>
        <button className="lang" onClick={onLang}>
          {text.lang}
        </button>
      </div>
      <p>{text.tableLead(people.length, picks.length)}</p>
      <div className="stack" style={{ marginTop: 16 }}>
        {seated.map((person) => {
          const intro = intros.find((item) => item.personId === person.id)
          const picked = picks.includes(person.id)
          return (
            <article key={person.id} className={`card${picked ? ' pick' : ''}`}>
              <button className="person-row" onClick={() => onOpen(person.id)}>
                <Avatar id={person.id} name={person.name} />
                <div>
                  <div className="name-line">
                    <strong>
                      {person.name}, {person.age}
                    </strong>
                    {picked && <span className="pick-badge chip">{text.pick}</span>}
                  </div>
                  <div className="meta">
                    <span>{person.city[lang]}</span>
                    <span>·</span>
                    <span>{person.onlineOk ? text.online : text.cityOnly}</span>
                  </div>
                </div>
              </button>
              <p className="note">{person.mcNote[lang]}</p>
              {intro && (
                <p className={`status${intro.status === 'pending' ? ' wait' : ''}`}>
                  {intro.status === 'matched' ? text.matched : text.pending}
                </p>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}

function Person({ text, lang, person, user, intro, left, onBack, onIntro, onChat, onReport }) {
  const [message, setMessage] = useState(() => (person && user ? draftIntro(user, person, lang) : ''))

  if (!person) return null

  const canIntro = !intro && left > 0

  return (
    <div className="scroll tight">
      <button className="ghost back" onClick={onBack}>
        ← {text.table}
      </button>
      <div className="person-hero">
        <Avatar id={person.id} name={person.name} large />
        <div>
          <h2>
            {person.name}, {person.age}
          </h2>
          <div className="meta">
            <span>{person.city[lang]}</span>
            <span>
              {text.looking}: {text.lookingFor[person.seeking]}
            </span>
          </div>
        </div>
      </div>
      <div className="tags">
        {person.tags[lang].map((tag) => (
          <span key={tag} className="tag">
            {tag}
          </span>
        ))}
      </div>
      <p className="note">{person.about[lang]}</p>
      <div className="hint" style={{ margin: '16px 0' }}>
        {person.mcNote[lang]}
      </div>
      {intro ? (
        <div className="stack">
          <p className={intro.status === 'matched' ? 'status' : 'status wait'}>
            {intro.status === 'matched' ? text.matched : text.pending}
          </p>
          {intro.status === 'matched' && (
            <button className="btn teal" onClick={onChat}>
              {text.openChat}
            </button>
          )}
          {intro.status === 'pending' && <p>{text.themPending}</p>}
        </div>
      ) : (
        <div className="stack">
          <label className="muted">{text.introduce}</label>
          <textarea className="field" value={message} onChange={(event) => setMessage(event.target.value)} />
          <button className="btn pink" disabled={!canIntro || !message.trim()} onClick={() => onIntro(message.trim())}>
            {left > 0 ? text.introduce : text.limit}
          </button>
          {left === 0 && <p>{text.limit}</p>}
        </div>
      )}
      <button className="ghost warn" style={{ marginTop: 18 }} onClick={onReport}>
        {text.report}
      </button>
    </div>
  )
}

function Chats({ text, lang, intros, chats, onOpen }) {
  const items = intros
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((intro) => ({ intro, person: PEOPLE.find((item) => item.id === intro.personId) }))
    .filter((item) => item.person)

  return (
    <div className="scroll">
      <h2>{text.chats}</h2>
      {items.length === 0 && <p>{text.emptyChats}</p>}
      <div className="stack" style={{ marginTop: 16 }}>
        {items.map(({ intro, person }) => {
          const last = (chats[person.id]?.messages || []).at(-1)
          return (
            <article key={person.id} className="card">
              <button className="chat-row" onClick={() => intro.status === 'matched' && onOpen(person.id)}>
                <Avatar id={person.id} name={person.name} />
                <div>
                  <strong>
                    {person.name}, {person.age}
                  </strong>
                  <p style={{ margin: '4px 0 0' }}>
                    {last ? last.text : intro.status === 'pending' ? text.themPending : person.mcNote[lang]}
                  </p>
                </div>
                <span className={`status${intro.status === 'pending' ? ' wait' : ''}`}>
                  {intro.status === 'matched' ? text.matched : text.waiting}
                </span>
              </button>
            </article>
          )
        })}
      </div>
    </div>
  )
}

function Chat({ text, lang, person, thread, intro, onBack, onSend }) {
  const [input, setInput] = useState('')
  const [hint, setHint] = useState('')

  if (!person) return null

  const messages = thread?.messages || []

  return (
    <>
      <div className="scroll">
        <button className="ghost back" onClick={onBack}>
          ← {text.chats}
        </button>
        <div className="name-line">
          <Avatar id={person.id} name={person.name} />
          <div>
            <strong>
              {person.name}, {person.age}
            </strong>
            <div className="meta">{person.city[lang]}</div>
          </div>
        </div>
        {intro?.status === 'matched' && <p className="eyebrow" style={{ marginTop: 16 }}>{text.firstFromMc}</p>}
        <div className="chat" style={{ marginTop: 12 }}>
          {messages.map((message, index) => (
            <div key={index} className={`bubble ${message.from}`}>
              {message.from !== 'me' && (
                <div className="who">{message.from === 'mc' ? text.mc : person.name}</div>
              )}
              {message.text}
            </div>
          ))}
          {intro?.status === 'pending' && <p>{text.themPending}</p>}
        </div>
        {hint && (
          <div className="hint" style={{ marginTop: 12 }}>
            {hint}
            <div>
              <button className="ghost" style={{ color: 'var(--teal)', marginTop: 8 }} onClick={() => setInput(hint)}>
                {text.useHint}
              </button>
            </div>
          </div>
        )}
      </div>
      {intro?.status === 'matched' && (
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault()
            if (!input.trim()) return
            onSend(input.trim())
            setInput('')
            setHint('')
          }}
        >
          <button
            className="chip"
            type="button"
            onClick={() => setHint(hint ? '' : suggestReply(person, lang) || mcHint(person, lang))}
          >
            {text.askMc}
          </button>
          <input value={input} onChange={(event) => setInput(event.target.value)} placeholder={text.messagePlaceholder} />
          <button className="btn teal" type="submit">
            {text.send}
          </button>
        </form>
      )}
    </>
  )
}

function Me({ state, text, onLang, onReset }) {
  const user = state.user
  const card = state.card

  return (
    <div className="scroll">
      <div className="topbar">
        <h2>{text.me}</h2>
        <button className="lang" onClick={onLang}>
          {text.lang}
        </button>
      </div>
      {user && card ? (
        <div className="card">
          <div className="person-hero">
            <Avatar id="me" name={user.name} large />
            <div>
              <h2>
                {user.name}, {user.age}
              </h2>
              <div className="meta">
                <span>{user.city}</span>
                <span>·</span>
                <span>{text.gender[user.gender]}</span>
              </div>
            </div>
          </div>
          <p className="serif">{card.headline}</p>
          <p className="note">{card.about}</p>
          <p>{card.looking}</p>
        </div>
      ) : (
        <p>{text.startHint}</p>
      )}
      <p style={{ marginTop: 18 }}>{text.safety}</p>
      <p>{text.demoNote}</p>
      <p>{text.resetHint}</p>
      <button className="btn secondary" onClick={onReset}>
        {text.reset}
      </button>
    </div>
  )
}
