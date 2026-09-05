const STEPS = [
  {
    id: 'name',
    field: 'name',
    prompt: {
      ru: 'Я Mrs. Crypto. Не веду ленту на тысячу лиц — собираю стол на двенадцать и представляю вас самой. Как к тебе обращаться?',
      en: 'I am Mrs. Crypto. I do not run a feed of a thousand faces. I set a table for twelve and introduce you myself. What do I call you?',
    },
  },
  {
    id: 'age',
    field: 'age',
    prompt: {
      ru: (name) => `${name}, сколько тебе лет? Только честно. Стол строго 18+.`,
      en: (name) => `${name}, how old are you? Be honest. The table is 18+ only.`,
    },
  },
  {
    id: 'gender',
    field: 'gender',
    prompt: {
      ru: 'Отметь себя — так я пойму, кому тебя можно представить.',
      en: 'Mark yourself — so I know who I can introduce you to.',
    },
    chips: [
      { label: { ru: 'Я женщина', en: 'I am a woman' }, value: 'woman' },
      { label: { ru: 'Я мужчина', en: 'I am a man' }, value: 'man' },
    ],
  },
  {
    id: 'seeking',
    field: 'seeking',
    prompt: {
      ru: 'Кого посадить рядом?',
      en: 'Who should I seat next to you?',
    },
    chips: [
      { label: { ru: 'Женщину', en: 'A woman' }, value: 'women' },
      { label: { ru: 'Мужчину', en: 'A man' }, value: 'men' },
      { label: { ru: 'Не важно', en: 'Anyone' }, value: 'everyone' },
    ],
  },
  {
    id: 'city',
    field: 'city',
    prompt: {
      ru: 'Из какого ты города? Если нормально начать в чате из другого конца света — так и напиши.',
      en: 'Which city? If starting in chat across the world is fine, say so.',
    },
  },
  {
    id: 'missed',
    field: 'missed',
    prompt: {
      ru: 'Что в тебе обычно не считывают с фото? Одна честная вещь.',
      en: 'What do people usually miss from a photo? One honest thing.',
    },
  },
  {
    id: 'dealbreaker',
    field: 'dealbreaker',
    prompt: {
      ru: 'И последнее: что для тебя твёрдое «нет»?',
      en: 'Last: what is a hard no for you?',
    },
  },
]

export function getStep(index) {
  return STEPS[index]
}

export function stepCount() {
  return STEPS.length
}

export function promptFor(step, lang, user) {
  const prompt = step.prompt[lang]
  return typeof prompt === 'function' ? prompt(user?.name || '') : prompt
}

export function parseAge(text) {
  const match = String(text).match(/\d{1,2}/)
  return match ? Number(match[0]) : NaN
}

export function inferOnline(text) {
  const value = text.toLowerCase()
  return /онлайн|online|чат|chat|мир|world|ок/.test(value)
}

export function writeCard(user, lang) {
  const who =
    lang === 'ru'
      ? { women: 'женщину', men: 'мужчину', everyone: 'человека, который умеет разговаривать' }
      : { women: 'a woman', men: 'a man', everyone: 'someone who can actually talk' }

  if (lang === 'ru') {
    const missed = (user.missed || 'Человек, которого не видно с первого кадра').replace(/[.!?…]$/, '')
    return {
      headline: `${user.name}, ${user.age} · не свайп, а стол`,
      about: `${missed}. ${user.city}. ${
        user.onlineOk ? 'Можно начать в чате.' : 'Хочу скорее живую встречу.'
      }`,
      looking: `Ищу ${who[user.seeking]}. Не надо: ${user.dealbreaker || 'игры и пустые «привет»'}.`,
    }
  }

  return {
    headline: `${user.name}, ${user.age} · a seat, not a swipe`,
    about: `${user.missed || 'Someone you cannot see from the first frame.'} Based in ${user.city}. ${
      user.onlineOk ? 'Chat-first is fine.' : 'Would rather meet in person.'
    }`,
    looking: `Looking for ${who[user.seeking]}. Hard no: ${user.dealbreaker || 'games and empty hellos'}.`,
  }
}

export function draftIntro(user, person, lang) {
  if (lang === 'ru') {
    return `Привет, ${person.name}. Я ${user.name}. MC сказала, что нас стоит посадить рядом — ${person.mcNote.ru} Если откликается, давай поговорим как люди.`
  }
  return `Hi ${person.name}. I am ${user.name}. MC sat us together — ${person.mcNote.en} If that lands, let’s talk like people.`
}

export function mcHint(person, lang) {
  if (lang === 'ru') {
    return `Не пиши «привет как дела». Отреагируй на её/его карточку: «${person.tags.ru[0]}» или на то, что я отметила. Один живой абзац лучше пяти милых строк.`
  }
  return `Do not write “hey, how are you”. Answer the card: “${person.tags.en[0]}” or what I marked. One living paragraph beats five cute lines.`
}

export function suggestReply(person, lang) {
  if (lang === 'ru') {
    return `Мне откликнулось про «${person.tags.ru[0]}». Расскажи, как выглядит твой обычный вечер — без версии для анкеты.`
  }
  return `I liked how you write about ${person.tags.en[0]}. What does a normal evening look like — not the bio version?`
}
