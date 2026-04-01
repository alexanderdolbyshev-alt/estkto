const TelegramBot = require("node-telegram-bot-api");

const TOKEN = "8624699110:AAFIMQdiHR32Tygam6XZu35nFJKZ-jiSnd8";
const bot = new TelegramBot(TOKEN, { polling: true });

// ═══════════════════════════════════════
// УТИЛИТЫ
// ═══════════════════════════════════════

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const random = (a, b) => Math.floor(Math.random() * (b - a) + a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const chance = (p) => Math.random() < p;

// ═══════════════════════════════════════
// ХРАНИЛИЩЕ
// ═══════════════════════════════════════

const profiles = new Map();
const searchQueue = [];
const activeChats = new Map();
const userLikes = new Map();
const userMatches = new Map();
const browsingState = new Map();
const fakeChatState = new Map();

// ═══════════════════════════════════════
// 🧠 ПАМЯТЬ ЧАТА (НОВОЕ)
// ═══════════════════════════════════════

const chatMemory = new Map();

function saveMessage(chatId, name, text, type = "msg") {
  if (!chatMemory.has(chatId)) chatMemory.set(chatId, []);

  const arr = chatMemory.get(chatId);
  arr.push({
    name,
    text,
    type,
    time: Date.now(),
  });

  if (arr.length > 20) arr.shift();
}

function getLastMessages(chatId, count = 5) {
  const arr = chatMemory.get(chatId);
  if (!arr) return [];
  return arr.slice(-count);
}

function getLastSpeakerMessage(chatId) {
  const arr = chatMemory.get(chatId);
  if (!arr || arr.length === 0) return null;
  return arr[arr.length - 1];
}

function wasTopicDiscussed(chatId, keyword) {
  const arr = chatMemory.get(chatId);
  if (!arr) return false;
  return arr.some((m) =>
    m.text.toLowerCase().includes(keyword.toLowerCase())
  );
}

// ═══════════════════════════════════════
// 👥 ОТНОШЕНИЯ МЕЖДУ ПЕРСОНАЖАМИ (НОВОЕ)
// ═══════════════════════════════════════

const relations = {
  pairs: [
    { a: "Алекс", b: "Дима", type: "friends" },
    { a: "Мила", b: "Кира", type: "besties" },
    { a: "Сергей", b: "Рома", type: "rivals" },
    { a: "Настя", b: "Макс", type: "flirt" },
    { a: "Лена", b: "Оля", type: "friends" },
    { a: "Никита", b: "Игорь", type: "respect" },
  ],

  dialogs: {
    friends: [
      [
        { s: "a", t: "эй {b}, ты тут?" },
        { s: "b", t: "да тут, куда я денусь" },
        { s: "a", t: "ахах, ну и ладно" },
      ],
      [
        { s: "a", t: "{b}, помнишь вчера?" },
        { s: "b", t: "а, это... да лучше не вспоминать 😂" },
        { s: "a", t: "ахахах точно" },
      ],
      [
        { s: "b", t: "{a}!" },
        { s: "a", t: "чего" },
        { s: "b", t: "ничего, просто проверяю 😄" },
        { s: "a", t: "дурак" },
        { s: "b", t: "сам такой" },
      ],
      [
        { s: "a", t: "{b}, ты когда спишь вообще?" },
        { s: "b", t: "а зачем спать" },
        { s: "a", t: "ну логично" },
      ],
      [
        { s: "a", t: "кстати {b} должен мне 100р" },
        { s: "b", t: "ЧТО" },
        { s: "b", t: "не было такого" },
        { s: "a", t: "😂 шучу расслабься" },
      ],
    ],

    besties: [
      [
        { s: "a", t: "{b}!!! ❤️" },
        { s: "b", t: "привет солнце 😊" },
        { s: "a", t: "как ты? я скучала" },
        { s: "b", t: "я тоже 🥰" },
      ],
      [
        { s: "b", t: "{a}, смотри что нашла" },
        { s: "a", t: "что?" },
        { s: "b", t: "забыла скинуть 😂" },
        { s: "a", t: "ну ты даёшь" },
      ],
      [
        { s: "a", t: "{b} ты самая классная тут" },
        { s: "b", t: "ой ну перестань" },
        { s: "a", t: "нет серьёзно!" },
        { s: "b", t: "❤️" },
      ],
    ],

    rivals: [
      [
        { s: "a", t: "{b}, опять ты тут" },
        { s: "b", t: "а ты типа нет?" },
        { s: "a", t: "ну ладно, мир" },
        { s: "b", t: "допустим" },
      ],
      [
        { s: "b", t: "не согласен с {a}" },
        { s: "a", t: "да ты вообще ни с чем не согласен" },
        { s: "b", t: "потому что ты чушь несёшь" },
        { s: "a", t: "ладно проехали" },
      ],
      [
        { s: "a", t: "{b} вечно спорит" },
        { s: "b", t: "я не спорю, я дискутирую" },
        { s: "a", t: "ага конечно 🙄" },
      ],
    ],

    flirt: [
      [
        { s: "a", t: "{b} 😏" },
        { s: "b", t: "чего?" },
        { s: "a", t: "ничего, просто смотрю" },
        { s: "b", t: "ну ладно 😄" },
      ],
      [
        { s: "b", t: "{a}, ты сегодня как?" },
        { s: "a", t: "скучаю 😏" },
        { s: "b", t: "по кому?" },
        { s: "a", t: "не скажу" },
        { s: "b", t: "палишься" },
      ],
      [
        { s: "a", t: "тут есть кто интересный?" },
        { s: "b", t: "я" },
        { s: "a", t: "скромно 😂" },
        { s: "b", t: "а что, правда" },
      ],
    ],

    respect: [
      [
        { s: "a", t: "{b}, хорошо сказал" },
        { s: "b", t: "спасибо, {a}" },
        { s: "a", t: "всегда уважал твоё мнение" },
      ],
      [
        { s: "b", t: "{a}, ты прав" },
        { s: "a", t: "ну, я старался" },
        { s: "b", t: "видно" },
      ],
      [
        { s: "a", t: "{b}, ты давно в таких чатах?" },
        { s: "b", t: "пару лет" },
        { s: "a", t: "уважаю" },
        { s: "b", t: "да ничего особенного" },
      ],
    ],
  },
};

// ═══════════════════════════════════════
// 📋 ТЕМЫ РАЗГОВОРОВ (НОВОЕ)
// ═══════════════════════════════════════

const liveTopics = [
  {
    trigger: "работа",
    lines: [
      { text: "кто чем занимается вообще?" },
      { text: "я программист" },
      { text: "а я в офисе сижу" },
      { text: "фрилансеры есть?" },
      { text: "мечтаю на удалёнку" },
    ],
  },
  {
    trigger: "город",
    lines: [
      { text: "кто откуда?" },
      { text: "москва" },
      { text: "питер" },
      { text: "ого, нас тут много" },
      { text: "а из маленьких городов кто?" },
    ],
  },
  {
    trigger: "скука",
    lines: [
      { text: "скучно..." },
      { text: "жиза" },
      { text: "давайте хоть что-то делать" },
      { text: "а что делать?" },
      { text: "ну хотя бы поболтаем" },
    ],
  },
  {
    trigger: "музыка",
    lines: [
      { text: "кто что слушает?" },
      { text: "рэп" },
      { text: "фу рэп" },
      { text: "а ты что слушаешь" },
      { text: "рок 🎸" },
      { text: "ну хоть не попса" },
    ],
  },
  {
    trigger: "еда",
    lines: [
      { text: "кто что ел сегодня?" },
      { text: "пиццу" },
      { text: "завидую" },
      { text: "я доширак 😅" },
      { text: "классика" },
    ],
  },
  {
    trigger: "погода",
    lines: [
      { text: "какая у вас погода?" },
      { text: "дождь 🌧" },
      { text: "солнце ☀️" },
      { text: "везёт, у нас серость" },
    ],
  },
  {
    trigger: "сон",
    lines: [
      { text: "кто во сколько ложится?" },
      { text: "в 3 ночи обычно" },
      { text: "тоже" },
      { text: "мы все совы тут" },
      { text: "жаворонки вымерли" },
    ],
  },
  {
    trigger: "игры",
    lines: [
      { text: "кто во что играет?" },
      { text: "дота" },
      { text: "кс" },
      { text: "мобилки 📱" },
      { text: "мобилки это не игры" },
      { text: "ну началось..." },
    ],
  },
  {
    trigger: "фильмы",
    lines: [
      { text: "что смотрели последнее?" },
      { text: "сериал один" },
      { text: "какой?" },
      { text: "не помню название 😂" },
      { text: "полезно" },
    ],
  },
  {
    trigger: "отношения",
    lines: [
      { text: "кто тут свободный?" },
      { text: "🙋" },
      { text: "🙋‍♀️" },
      { text: "оо тут движ" },
      { text: "знакомьтесь 😂" },
    ],
  },
  {
    trigger: "учёба",
    lines: [
      { text: "тут студенты есть?" },
      { text: "я" },
      { text: "какой курс?" },
      { text: "3й, умираю" },
      { text: "жиза, у меня 4й" },
    ],
  },
  {
    trigger: "мемы",
    lines: [
      { text: "кидайте мемы" },
      { text: "тут нельзя вроде" },
      { text: "грустно" },
      { text: "опишите словами 😂" },
      { text: "это не то" },
    ],
  },
  {
    trigger: "ночь",
    lines: [
      { text: "почему вы все не спите?" },
      { text: "а зачем" },
      { text: "сон для слабых" },
      { text: "ахах" },
      { text: "завтра пожалеем" },
    ],
  },
  {
    trigger: "возраст",
    lines: [
      { text: "кому сколько лет?" },
      { text: "22" },
      { text: "19" },
      { text: "25" },
      { text: "норм разброс" },
    ],
  },
];

// темы, которые уже обсуждались
const discussedTopics = new Map();

// ═══════════════════════════════════════
// 🧩 КОНТЕКСТНЫЕ ОТВЕТЫ (НОВОЕ)
// ═══════════════════════════════════════

const contextRules = [
  // вопросы
  {
    match: (t) => t.endsWith("?") || t.includes("?"),
    replies: [
      "да", "нет", "возможно", "хз если честно",
      "ну наверное", "зависит", "а тебе зачем?",
      "мб", "скорее да", "скорее нет",
      "не уверен", "сложный вопрос", "🤔",
    ],
  },
  // кто-то ищет людей
  {
    match: (t) =>
      t.includes("кто тут") ||
      t.includes("есть кто") ||
      t.includes("живые"),
    replies: [
      "я тут", "тут", "живой 🙋", "есть",
      "на месте", "присутствую", "🖐",
    ],
  },
  // приветствие
  {
    match: (t) => {
      const low = t.toLowerCase();
      return (
        low.includes("привет") ||
        low.includes("хай") ||
        low.includes("здаров") ||
        low === "ку" ||
        low === "прив"
      );
    },
    replies: [
      "привет!", "хай", "ку", "здарова",
      "приветик", "👋", "о, привет",
    ],
  },
  // прощание
  {
    match: (t) => {
      const low = t.toLowerCase();
      return (
        low.includes("пока") ||
        low.includes("ушёл") ||
        low.includes("я ушел") ||
        low.includes("до свидания") ||
        low.includes("бб")
      );
    },
    replies: [
      "пока!", "бб", "до встречи", "👋",
      "не пропадай", "заходи ещё",
    ],
  },
  // согласие/несогласие в контексте
  {
    match: (t) => t.includes("согласен") || t.includes("плюсую"),
    replies: [
      "тоже согласен", "+", "аналогично",
      "ну не знаю", "спорно", "мб",
    ],
  },
  // скука
  {
    match: (t) => {
      const low = t.toLowerCase();
      return low.includes("скучно") || low.includes("скука");
    },
    replies: [
      "жиза", "тоже скучаю", "давайте что-нибудь делать",
      "аналогично", "😴", "поболтаем тогда",
    ],
  },
  // смех
  {
    match: (t) =>
      t.includes("ахах") ||
      t.includes("😂") ||
      t.includes("💀") ||
      t.includes("лол") ||
      t.includes("ору"),
    replies: [
      "😂", "ахах", "ору", "💀", "не могу",
      "стоп я плачу", "хватит 😂",
    ],
  },
  // упоминание еды
  {
    match: (t) => {
      const low = t.toLowerCase();
      return (
        low.includes("есть") ||
        low.includes("еда") ||
        low.includes("пицц") ||
        low.includes("жрать") ||
        low.includes("кушать")
      );
    },
    replies: [
      "я тоже хочу есть", "теперь и я голодный",
      "зачем напомнил 😭", "пошёл за едой",
    ],
  },
  // поздно/ночь
  {
    match: (t) => {
      const low = t.toLowerCase();
      return (
        low.includes("спать") ||
        low.includes("поздно") ||
        low.includes("ночь") ||
        low.includes("3 часа")
      );
    },
    replies: [
      "сон для слабых", "тоже надо бы",
      "ещё рано", "я не усну всё равно",
      "завтра посплю", "😴",
    ],
  },
];

// ═══════════════════════════════════════
// 💬 «МЫСЛИ ВСЛУХ» ПЕРСОНАЖЕЙ (НОВОЕ)
// ═══════════════════════════════════════

const randomThoughts = {
  Алекс: [
    "что-то чат сегодня странный",
    "ладно я тут посижу молча",
    "кофе бы...",
    "телефон садится",
    "опять дождь за окном",
  ],
  Мила: [
    "тут так мило сегодня ☺️",
    "кстати всем хорошего дня!",
    "хочу мороженку 🍦",
    "у меня кот на клавиатуре сидит",
    "ой, чуть чай не пролила",
  ],
  Дима: [
    "кто-то стикер киньте",
    "я тут с телефона, лагает",
    "только что видел мем — умер 💀",
    "ладно я пока молча посижу",
    "😂 вспомнил кое-что",
  ],
  Кира: [
    "интересный у вас тут чат",
    "я просто наблюдаю",
    "хм...",
    "не обращайте внимания, я тихо сижу",
    "📖",
  ],
  Сергей: [
    "народ, подъём!",
    "давайте движ какой-нибудь",
    "что-то скучновато",
    "где все?",
    "ну давайте активнее!",
  ],
  Никита: [
    "интересная тенденция...",
    "а вот это мне напомнило одну статью",
    "🤓",
    "хм, если подумать...",
    "а вы знали что...",
  ],
  Оля: [
    "ой я опять не туда зашла",
    "подождите, разберусь с телефоном",
    "АА У МЕНЯ КАПС БЫЛ",
    "сорри если что",
    "я нечаянно",
  ],
  Настя: [
    "тут есть кто интересный? 👀",
    "мне скучно...",
    "кто-нибудь развлеките меня",
    "😏",
    "хочу познакомиться с кем-нибудь",
  ],
  Рома: [
    "подозрительно тут...",
    "а мне кажется или тут боты?",
    "ну посмотрим",
    "я пока наблюдаю",
    "🤨",
  ],
  Лена: [
    "ой я столько хочу рассказать!",
    "кстати, а вы знаете что...",
    "ой забыла что хотела сказать",
    "у нас сейчас такая погода! 🌤",
    "мне подруга вчера такое рассказала...",
  ],
  Макс: [
    "только что катку проиграл 😤",
    "ладно ещё одну и спать",
    "кто на стиме? добавляйте",
    "рандомы задолбали",
    "геймеры поймут 🎮",
  ],
  Игорь: [
    "хороший вечер, спокойный",
    "давно таких чатов не видел",
    "приятная атмосфера",
    "тут без токсика — редкость",
    "уважаю всех присутствующих",
  ],
};

// ═══════════════════════════════════════
// 📊 СОСТОЯНИЕ «НАСТРОЕНИЯ» ЧАТА (НОВОЕ)
// ═══════════════════════════════════════

function getChatMood(chatId) {
  const history = getLastMessages(chatId, 10);
  if (history.length < 3) return "neutral";

  let laughCount = 0;
  let questionCount = 0;
  let silenceTime = 0;

  for (const m of history) {
    const t = m.text.toLowerCase();
    if (
      t.includes("😂") ||
      t.includes("ахах") ||
      t.includes("💀") ||
      t.includes("ору") ||
      t.includes("лол")
    )
      laughCount++;
    if (t.includes("?")) questionCount++;
  }

  if (laughCount > 3) return "funny";
  if (questionCount > 3) return "curious";
  return "neutral";
}

// ═══════════════════════════════════════
// КОНСТАНТЫ ПРОФИЛЯ
// ═══════════════════════════════════════

const INTERESTS = {
  music: "🎵 Музыка",
  movies: "🎬 Кино",
  games: "🎮 Игры",
  sports: "⚽ Спорт",
  travel: "✈️ Путешествия",
  food: "🍕 Еда",
  books: "📚 Книги",
  tech: "💻 Технологии",
  art: "🎨 Искусство",
  photo: "📸 Фотография",
  nature: "🌿 Природа",
  anime: "🎌 Аниме",
};

const GENDERS = {
  male: "👨 Парень",
  female: "👩 Девушка",
  other: "🌈 Другое",
};

const MOODS = {
  talk: "💬 Поболтать",
  flirt: "😏 Флирт",
  friends: "🤝 Дружба",
  bored: "😴 Скучно",
};

// ═══════════════════════════════════════
// ПЕРСОНАЖИ
// ═══════════════════════════════════════

const fakePersonas = {
  Алекс: {
    phrases: [
      "да вроде норм", "ну ок", "пойдет", "хз",
      "забей", "ну такое", "мне пофиг", "а смысл",
      "ладно проехали", "можно и так", "без разницы",
      "мне норм", "да не суть", "ну допустим",
    ],
    reactions: ["👍", "ну", "ага", "мб", "ок"],
    greetings: ["йо", "прив", "здаров", "ку"],
    speed: [600, 1500],
    emoji: 0.1,
  },
  Мила: {
    phrases: [
      "мило тут 😄", "мне нравится", "уютненько",
      "какие вы классные", "обожаю", "🥰",
      "а мне нра", "вау", "ну прелесть",
      "ой как здорово", "ребят вы лучшие",
    ],
    reactions: ["😊", "мило!", "ахах", "🥰", "ой да"],
    greetings: ["приветик!", "хай 😊", "ой привет", "здрасьте 🌸"],
    speed: [800, 2200],
    emoji: 0.4,
  },
  Дима: {
    phrases: [
      "ахах", "лол", "ну да", "рофл", "кек",
      "ору", "💀", "жиза", "ну ты дал",
      "я умер", "это топ", "ору не могу",
    ],
    reactions: ["😂", "ахах", "💀", "ору", "жиза"],
    greetings: ["ахах", "чё как", "оп", "здаров мужики"],
    speed: [400, 1200],
    emoji: 0.3,
  },
  Кира: {
    phrases: [
      "наблюдаю", "интересно", "хм", "...",
      "любопытно", "ну-ну", "продолжайте",
      "я тут", "слежу", "тихо читаю",
      "не обращайте внимания",
    ],
    reactions: ["хм", "...", "🤔", "ну-ну", "вот как"],
    greetings: [".", "зашла", "тут", "привет"],
    speed: [1200, 3500],
    emoji: 0.05,
  },
  Сергей: {
    phrases: [
      "есть кто?", "живые?", "что тут", "ау",
      "куда все делись", "давайте общаться",
      "не спите", "активнее", "народ",
      "ну чё молчим", "подъем",
    ],
    reactions: ["во!", "давай!", "го", "ну!", "наконец-то"],
    greetings: ["есть кто?", "здорова", "народ", "живые есть?"],
    speed: [500, 1500],
    emoji: 0.1,
  },
  Никита: {
    phrases: [
      "...", "хм ладно", "а если подумать",
      "спорное утверждение", "зависит от контекста",
      "ну формально да", "есть нюансы",
      "позвольте не согласиться", "технически да",
    ],
    reactions: ["ну такое", "спорно", "🤓", "не факт", "зависит"],
    greetings: ["добрый вечер", "приветствую", "всем привет"],
    speed: [1000, 2800],
    emoji: 0.05,
  },
  Оля: {
    phrases: [
      "ой не туда написала", "подождите", "АААА",
      "блин промахнулась", "ладно неважно",
      "забудьте", "ой всё", "а тут модеры есть?",
      "я тупанула", "ой можно вопрос",
    ],
    reactions: ["ОЙ", "😳", "упс", "аа", "ой ладно"],
    greetings: ["ой", "аааа привет", "ЗДРАСЬТЕ", "ОЙ"],
    speed: [300, 900],
    emoji: 0.2,
  },
  Настя: {
    phrases: [
      "кто тут интересный? 😏", "скучно одной",
      "напишите кто-нибудь", "хочу общаться",
      "кто хочет поболтать?", "развлеките меня",
      "😏", "интересненько", "кто самый смелый?",
    ],
    reactions: ["😏", "ого", "хм 😉", "ну давай", "интересно"],
    greetings: ["приветик 💕", "хай", "о народ", "ну привет"],
    speed: [600, 1800],
    emoji: 0.35,
  },
  Рома: {
    phrases: [
      "опять боты наверное", "живые вообще есть?",
      "сомневаюсь", "ну-ну", "подозрительно",
      "а это точно люди?", "странный чат",
      "ну посижу посмотрю", "если что я ухожу",
    ],
    reactions: ["сомнительно", "ну-ну", "🤨", "хм", "допустим"],
    greetings: ["ну здаров", "чё тут", "опять чат"],
    speed: [800, 2200],
    emoji: 0.05,
  },
  Лена: {
    phrases: [
      "я сегодня скучаю на работе",
      "кто откуда?", "можно глупый вопрос?",
      "я тут первый раз", "подруга скинула",
      "расскажите что-нибудь", "у нас дождь 🌧",
      "ой много болтаю 😅", "кстати сколько вам лет?",
    ],
    reactions: ["ого!", "серьезно?", "вау!", "правда?", "не может быть!"],
    greetings: ["привеет!", "всем хай!", "здрасьте!", "ооо чат!"],
    speed: [400, 1300],
    emoji: 0.25,
  },
  Макс: {
    phrases: [
      "кто во что играет?", "го кс?", "геймеры есть?",
      "я с катки", "дота лучше", "пк мастер рейс",
      "скиньте ники", "пошел на катку", "рейтинг дно",
    ],
    reactions: ["гг", "изи", "рофл", "💪", "го"],
    greetings: ["гг", "ку", "йоу", "здаров"],
    speed: [300, 1000],
    emoji: 0.1,
  },
  Игорь: {
    phrases: [
      "давайте знакомиться", "я тут недавно",
      "нормальный чат вроде", "спокойно тут",
      "без токсика приятно", "давно таких не видел",
      "добавлю в избранное", "кто создатель?",
    ],
    reactions: ["верно", "согласен", "точно", "пожалуй", "да уж"],
    greetings: ["добрый день", "привет всем", "здравствуйте"],
    speed: [900, 2500],
    emoji: 0.05,
  },
};

const fakeNames = Object.keys(fakePersonas);

// ═══════════════════════════════════════
// ДИАЛОГИ (обычные)
// ═══════════════════════════════════════

const fakeDialogs = [
  [
    { s: 0, t: "ты тут давно?" },
    { s: 1, t: "не особо, минут 10" },
    { s: 0, t: "и как тут?" },
    { s: 1, t: "ну пока норм" },
  ],
  [
    { s: 0, t: "кто из москвы?" },
    { s: 1, t: "я" },
    { s: 2, t: "и я" },
    { s: 0, t: "о, нас тут много" },
  ],
  [
    { s: 0, t: "вы реально все живые?" },
    { s: 1, t: "нет я робот 🤖" },
    { s: 2, t: "😂😂" },
    { s: 1, t: "шучу конечно" },
  ],
  [
    { s: 0, t: "давайте в игру?" },
    { s: 1, t: "в какую" },
    { s: 0, t: "правда или действие" },
    { s: 1, t: "давайте попробуем" },
  ],
  [
    { s: 0, t: "кто чай пьёт?" },
    { s: 1, t: "я! 🍵" },
    { s: 2, t: "я кофе" },
    { s: 0, t: "тоже считается" },
  ],
  [
    { s: 0, t: "чё все молчат" },
    { s: 1, t: "думаем" },
    { s: 0, t: "о чём?" },
    { s: 1, t: "о смысле жизни" },
    { s: 2, t: "ахахах" },
  ],
];

// приглашения
const fakeRoomInvites = [
  ["кстати есть чат поменьше", "там поспокойнее", "кому надо — пишите"],
  ["давайте отдельную комнату?", "тут много народу"],
  ["у меня закрытый чат", "человек 15, все свои", "кому интересно — стучитесь"],
];

// лс
const fakeDMs = [
  { intro: "пишет тебе в лс", lines: ["привет) можно вопрос?", "ты откуда?", "давно тут?"] },
  { intro: "написал(а) тебе", lines: ["хэй", "ты классный/ая 😊", "чем занимаешься?"] },
  { intro: "отправил(а) сообщение", lines: ["ку) добавь меня", "хочешь в другой чат?"] },
];

// ═══════════════════════════════════════
// ПРОФИЛЬ
// ═══════════════════════════════════════

function getProfile(userId) {
  if (!profiles.has(userId)) {
    profiles.set(userId, {
      id: userId,
      name: null,
      age: null,
      gender: null,
      interests: [],
      bio: null,
      photo: null,
      mood: null,
      state: "new",
      settings: { ageMin: 16, ageMax: 99, genderPref: "any" },
      stats: { chats: 0, likes: 0, matches: 0 },
      createdAt: Date.now(),
    });
  }
  return profiles.get(userId);
}

function isComplete(p) {
  return p.name && p.age && p.gender;
}

function formatCard(p, full = false) {
  const ints =
    p.interests.map((i) => INTERESTS[i] || i).join(", ") || "не указаны";
  const g = GENDERS[p.gender] || "—";

  if (full) {
    let t = `👤 *Твой профиль*\n\n`;
    t += `Имя: *${p.name || "—"}*\n`;
    t += `Возраст: *${p.age || "—"}*\n`;
    t += `Пол: *${g}*\n`;
    t += `Интересы: ${ints}\n`;
    t += `О себе: _${p.bio || "не указано"}_\n\n`;
    t += `📊 Чатов: ${p.stats.chats} | ❤️ Лайков: ${p.stats.likes} | 🔥 Мэтчей: ${p.stats.matches}`;
    return t;
  }

  let t = `*${p.name}*, ${p.age}\n${g}\n`;
  if (p.bio) t += `\n📝 _${p.bio}_\n`;
  t += `\n🏷 ${ints}`;
  return t;
}

function commonInterests(a, b) {
  return a.interests.filter((i) => b.interests.includes(i)).length;
}

// ═══════════════════════════════════════
// КЛАВИАТУРЫ
// ═══════════════════════════════════════

function kb(rows) {
  return { reply_markup: { inline_keyboard: rows } };
}

function mainMenuKb() {
  return kb([
    [{ text: "🔍 Найти собеседника", callback_data: "search" }],
    [{ text: "❤️ Найти пару (Tinder)", callback_data: "tinder" }],
    [{ text: "👤 Мой профиль", callback_data: "profile" }],
    [{ text: "⚙️ Настройки", callback_data: "settings" }],
  ]);
}

function profileKb() {
  return kb([
    [
      { text: "✏️ Имя", callback_data: "ed_name" },
      { text: "✏️ Возраст", callback_data: "ed_age" },
    ],
    [
      { text: "✏️ Пол", callback_data: "ed_gender" },
      { text: "✏️ Интересы", callback_data: "ed_interests" },
    ],
    [
      { text: "✏️ О себе", callback_data: "ed_bio" },
      { text: "📸 Фото", callback_data: "ed_photo" },
    ],
    [{ text: "◀️ Меню", callback_data: "menu" }],
  ]);
}

function genderKb(prefix) {
  return kb([
    [
      { text: "👨 Парень", callback_data: `${prefix}_male` },
      { text: "👩 Девушка", callback_data: `${prefix}_female` },
    ],
    [{ text: "🌈 Другое", callback_data: `${prefix}_other` }],
  ]);
}

function interestsKb(selected = []) {
  const keys = Object.keys(INTERESTS);
  const rows = [];
  for (let i = 0; i < keys.length; i += 2) {
    const row = [];
    for (let j = i; j < Math.min(i + 2, keys.length); j++) {
      const k = keys[j];
      const sel = selected.includes(k);
      row.push({
        text: (sel ? "✅ " : "") + INTERESTS[k],
        callback_data: `int_${k}`,
      });
    }
    rows.push(row);
  }
  rows.push([{ text: "✅ Готово", callback_data: "int_done" }]);
  return kb(rows);
}

function searchKb() {
  return kb([[{ text: "❌ Отменить поиск", callback_data: "cancel_search" }]]);
}

function chatKb() {
  return kb([
    [
      { text: "❤️ Лайк", callback_data: "chat_like" },
      { text: "⏭ Следующий", callback_data: "chat_next" },
    ],
    [{ text: "🚪 Завершить чат", callback_data: "chat_end" }],
  ]);
}

function tinderKb() {
  return kb([
    [
      { text: "❤️ Нравится", callback_data: "sw_like" },
      { text: "👎 Дальше", callback_data: "sw_skip" },
    ],
    [{ text: "🚪 Выйти", callback_data: "sw_exit" }],
  ]);
}

function settingsKb(p) {
  const gp =
    p.settings.genderPref === "any"
      ? "Все"
      : GENDERS[p.settings.genderPref] || "Все";
  return kb([
    [{ text: `🎯 Ищу: ${gp}`, callback_data: "set_gpref" }],
    [
      { text: `📅 От ${p.settings.ageMin}`, callback_data: "set_amin" },
      { text: `📅 До ${p.settings.ageMax}`, callback_data: "set_amax" },
    ],
    [{ text: "🎭 Настроение", callback_data: "set_mood" }],
    [{ text: "◀️ Меню", callback_data: "menu" }],
  ]);
}

// ═══════════════════════════════════════
// НАВИГАЦИЯ
// ═══════════════════════════════════════

async function showMenu(chatId) {
  const p = getProfile(chatId);
  p.state = "idle";
  try {
    await bot.sendMessage(
      chatId,
      `🏠 *Главное меню*\n\nПривет, *${p.name || "друг"}*! Выбирай:`,
      { parse_mode: "Markdown", ...mainMenuKb() }
    );
  } catch (e) {}
}

async function showProfile(chatId) {
  const p = getProfile(chatId);
  const text = formatCard(p, true);
  try {
    if (p.photo) {
      await bot.sendPhoto(chatId, p.photo, {
        caption: text,
        parse_mode: "Markdown",
        ...profileKb(),
      });
    } else {
      await bot.sendMessage(chatId, text, {
        parse_mode: "Markdown",
        ...profileKb(),
      });
    }
  } catch (e) {}
}

// ═══════════════════════════════════════
// РЕГИСТРАЦИЯ
// ═══════════════════════════════════════

async function startSetup(chatId) {
  const p = getProfile(chatId);
  p.state = "s_name";
  await bot.sendMessage(
    chatId,
    "👋 *Добро пожаловать в ЕстьКто!*\n\n" +
      "Здесь ты найдёшь новых друзей, собеседников или пару.\n\n" +
      "Давай создадим твой профиль.\n\n" +
      "✏️ *Как тебя зовут?*",
    { parse_mode: "Markdown" }
  );
}

async function handleSetup(chatId, text) {
  const p = getProfile(chatId);

  switch (p.state) {
    case "s_name":
    case "ed_name":
      p.name = text.trim().slice(0, 30);
      if (p.state === "ed_name") {
        p.state = "idle";
        await bot.sendMessage(chatId, `✅ Имя: *${p.name}*`, {
          parse_mode: "Markdown",
        });
        return showProfile(chatId);
      }
      p.state = "s_age";
      await bot.sendMessage(
        chatId,
        `Рад знакомству, *${p.name}*! 😊\n\n📅 *Сколько тебе лет?*`,
        { parse_mode: "Markdown" }
      );
      break;

    case "s_age":
    case "ed_age": {
      const age = parseInt(text);
      if (isNaN(age) || age < 13 || age > 99) {
        return bot.sendMessage(chatId, "❌ Укажи возраст от 13 до 99");
      }
      p.age = age;
      if (p.state === "ed_age") {
        p.state = "idle";
        await bot.sendMessage(chatId, `✅ Возраст: *${p.age}*`, {
          parse_mode: "Markdown",
        });
        return showProfile(chatId);
      }
      p.state = "s_gender";
      await bot.sendMessage(chatId, "👤 *Укажи свой пол:*", {
        parse_mode: "Markdown",
        ...genderKb("sg"),
      });
      break;
    }

    case "s_bio":
    case "ed_bio":
      p.bio = text.trim().slice(0, 200);
      if (p.state === "ed_bio") {
        p.state = "idle";
        await bot.sendMessage(chatId, "✅ Описание обновлено!");
        return showProfile(chatId);
      }
      p.state = "idle";
      await bot.sendMessage(
        chatId,
        "🎉 *Профиль создан!*\n\n" + formatCard(p, true),
        { parse_mode: "Markdown" }
      );
      await delay(1000);
      await showMenu(chatId);
      break;

    case "set_amin": {
      const amin = parseInt(text);
      if (isNaN(amin) || amin < 13 || amin > 99) {
        return bot.sendMessage(chatId, "❌ Число от 13 до 99");
      }
      p.settings.ageMin = amin;
      p.state = "idle";
      await bot.sendMessage(chatId, `✅ Мин. возраст: ${amin}`);
      break;
    }

    case "set_amax": {
      const amax = parseInt(text);
      if (isNaN(amax) || amax < 13 || amax > 99) {
        return bot.sendMessage(chatId, "❌ Число от 13 до 99");
      }
      p.settings.ageMax = amax;
      p.state = "idle";
      await bot.sendMessage(chatId, `✅ Макс. возраст: ${amax}`);
      break;
    }
  }
}

// ═══════════════════════════════════════
// ПОИСК И МАТЧИНГ
// ═══════════════════════════════════════

function isCompatible(a, b) {
  if (a.settings.genderPref !== "any" && b.gender !== a.settings.genderPref)
    return false;
  if (b.age < a.settings.ageMin || b.age > a.settings.ageMax) return false;
  return true;
}

async function startSearch(chatId) {
  const p = getProfile(chatId);

  if (!isComplete(p)) {
    await bot.sendMessage(chatId, "❌ Сначала заполни профиль!");
    return startSetup(chatId);
  }

  if (p.state === "searching" || p.state === "in_chat") {
    return bot.sendMessage(chatId, "⚠️ Ты уже в поиске или в чате!");
  }

  p.state = "searching";
  searchQueue.push({ userId: chatId, time: Date.now() });

  await bot.sendMessage(
    chatId,
    `🔍 *Ищем собеседника...*\n\n` +
      `⏳ В очереди: ${searchQueue.length}\n\n` +
      `💬 Пока ждёшь — общий чат ниже 👇`,
    { parse_mode: "Markdown", ...searchKb() }
  );

  startFake(chatId);
  tryMatch(chatId);
}

function tryMatch(userId) {
  const p = getProfile(userId);
  if (p.state !== "searching") return;

  const myIdx = searchQueue.findIndex((q) => q.userId === userId);
  if (myIdx === -1) return;

  let bestIdx = -1;
  let bestScore = -1;

  for (let i = 0; i < searchQueue.length; i++) {
    if (i === myIdx) continue;
    const candidate = getProfile(searchQueue[i].userId);
    if (!isCompatible(p, candidate)) continue;
    if (!isCompatible(candidate, p)) continue;
    let score = commonInterests(p, candidate);
    if (p.mood && candidate.mood && p.mood === candidate.mood) score += 2;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx !== -1) {
    const partnerId = searchQueue[bestIdx].userId;
    const removeIds = [userId, partnerId];
    for (let i = searchQueue.length - 1; i >= 0; i--) {
      if (removeIds.includes(searchQueue[i].userId)) {
        searchQueue.splice(i, 1);
      }
    }
    connectPair(userId, partnerId);
    return;
  }

  setTimeout(() => {
    if (getProfile(userId).state === "searching") tryMatch(userId);
  }, 5000);
}

async function connectPair(id1, id2) {
  stopFake(id1);
  stopFake(id2);

  activeChats.set(id1, id2);
  activeChats.set(id2, id1);

  const p1 = getProfile(id1);
  const p2 = getProfile(id2);
  p1.state = "in_chat";
  p2.state = "in_chat";
  p1.stats.chats++;
  p2.stats.chats++;

  const common = p1.interests.filter((i) => p2.interests.includes(i));
  const commonText =
    common.length > 0
      ? `\n\n🎯 Общие интересы: ${common.map((i) => INTERESTS[i]).join(", ")}`
      : "";

  await bot.sendMessage(
    id1,
    `✅ *Собеседник найден!*\n\n${formatCard(p2)}${commonText}\n\n💬 Пиши — сообщения пересылаются.`,
    { parse_mode: "Markdown", ...chatKb() }
  );

  await bot.sendMessage(
    id2,
    `✅ *Собеседник найден!*\n\n${formatCard(p1)}${commonText}\n\n💬 Пиши — сообщения пересылаются.`,
    { parse_mode: "Markdown", ...chatKb() }
  );
}

async function endChat(userId, reason = "end") {
  const partnerId = activeChats.get(userId);
  activeChats.delete(userId);
  if (partnerId) activeChats.delete(partnerId);

  const p = getProfile(userId);
  p.state = "idle";

  if (partnerId) {
    const pp = getProfile(partnerId);
    pp.state = "idle";
    if (reason === "end") {
      await bot.sendMessage(userId, "🚪 Чат завершён.", mainMenuKb());
      await bot.sendMessage(partnerId, "🚪 Собеседник завершил чат.", mainMenuKb());
    } else if (reason === "next") {
      await bot.sendMessage(partnerId, "⏭ Собеседник ушёл к следующему.", mainMenuKb());
    }
  } else {
    await bot.sendMessage(userId, "🚪 Чат завершён.", mainMenuKb());
  }
}

async function cancelSearch(userId) {
  const p = getProfile(userId);
  const idx = searchQueue.findIndex((q) => q.userId === userId);
  if (idx !== -1) searchQueue.splice(idx, 1);
  stopFake(userId);
  p.state = "idle";
  await bot.sendMessage(userId, "❌ Поиск отменён.", mainMenuKb());
}

// ═══════════════════════════════════════
// ПЕРЕСЫЛКА
// ═══════════════════════════════════════

async function forwardMsg(userId, msg) {
  const partnerId = activeChats.get(userId);
  if (!partnerId) return;
  const p = getProfile(userId);

  try {
    if (msg.text) {
      await bot.sendMessage(partnerId, `*${p.name}:* ${msg.text}`, {
        parse_mode: "Markdown",
      });
    } else if (msg.photo) {
      const fid = msg.photo[msg.photo.length - 1].file_id;
      await bot.sendPhoto(partnerId, fid, {
        caption: `📸 *${p.name}*${msg.caption ? "\n" + msg.caption : ""}`,
        parse_mode: "Markdown",
      });
    } else if (msg.sticker) {
      await bot.sendSticker(partnerId, msg.sticker.file_id);
    } else if (msg.voice) {
      await bot.sendVoice(partnerId, msg.voice.file_id, {
        caption: `🎤 *${p.name}*`,
        parse_mode: "Markdown",
      });
    } else if (msg.video_note) {
      await bot.sendVideoNote(partnerId, msg.video_note.file_id);
    } else if (msg.video) {
      await bot.sendVideo(partnerId, msg.video.file_id, {
        caption: `🎬 *${p.name}*`,
        parse_mode: "Markdown",
      });
    } else if (msg.document) {
      await bot.sendDocument(partnerId, msg.document.file_id, {
        caption: `📎 *${p.name}*`,
        parse_mode: "Markdown",
      });
    } else if (msg.animation) {
      await bot.sendAnimation(partnerId, msg.animation.file_id);
    }
  } catch (e) {
    console.error("Forward error:", e.message);
  }
}

// ═══════════════════════════════════════
// TINDER
// ═══════════════════════════════════════

async function startTinder(chatId) {
  const p = getProfile(chatId);
  if (!isComplete(p)) {
    await bot.sendMessage(chatId, "❌ Сначала заполни профиль!");
    return startSetup(chatId);
  }

  const liked = userLikes.get(chatId) || new Set();
  const matched = userMatches.get(chatId) || new Set();

  const candidates = [];
  for (const [id, cp] of profiles.entries()) {
    if (id === chatId) continue;
    if (!isComplete(cp)) continue;
    if (!isCompatible(p, cp)) continue;
    if (liked.has(id) || matched.has(id)) continue;
    candidates.push(id);
  }

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  candidates.sort(
    (a, b) => commonInterests(p, getProfile(b)) - commonInterests(p, getProfile(a))
  );

  if (candidates.length === 0) {
    await bot.sendMessage(
      chatId,
      "😔 *Пока нет подходящих профилей*\nПопробуй позже.",
      { parse_mode: "Markdown", ...mainMenuKb() }
    );
    return;
  }

  p.state = "browsing";
  browsingState.set(chatId, { candidates, index: 0 });

  await bot.sendMessage(
    chatId,
    `💘 *Tinder-режим*\n\nНайдено ${candidates.length} анкет. Поехали!`,
    { parse_mode: "Markdown" }
  );
  await delay(500);
  showNextCard(chatId);
}

async function showNextCard(chatId) {
  const bs = browsingState.get(chatId);
  if (!bs) return;

  if (bs.index >= bs.candidates.length) {
    await bot.sendMessage(chatId, "📭 *Анкеты закончились!*", {
      parse_mode: "Markdown",
      ...mainMenuKb(),
    });
    getProfile(chatId).state = "idle";
    browsingState.delete(chatId);
    return;
  }

  const candidateId = bs.candidates[bs.index];
  const cp = getProfile(candidateId);
  const card = formatCard(cp);
  const p = getProfile(chatId);
  const common = commonInterests(p, cp);
  const match = common > 0 ? `\n\n🎯 Совпадений: ${common}` : "";

  try {
    if (cp.photo) {
      await bot.sendPhoto(chatId, cp.photo, {
        caption: `${card}${match}`,
        parse_mode: "Markdown",
        ...tinderKb(),
      });
    } else {
      await bot.sendMessage(chatId, `${card}${match}\n\n_📷 Нет фото_`, {
        parse_mode: "Markdown",
        ...tinderKb(),
      });
    }
  } catch (e) {}
}

async function handleSwipe(chatId, action) {
  const bs = browsingState.get(chatId);
  if (!bs) return;
  const candidateId = bs.candidates[bs.index];
  const p = getProfile(chatId);

  if (action === "like") {
    if (!userLikes.has(chatId)) userLikes.set(chatId, new Set());
    userLikes.get(chatId).add(candidateId);
    p.stats.likes++;

    const theirLikes = userLikes.get(candidateId);
    if (theirLikes && theirLikes.has(chatId)) {
      if (!userMatches.has(chatId)) userMatches.set(chatId, new Set());
      if (!userMatches.has(candidateId)) userMatches.set(candidateId, new Set());
      userMatches.get(chatId).add(candidateId);
      userMatches.get(candidateId).add(chatId);
      p.stats.matches++;
      const cp = getProfile(candidateId);
      cp.stats.matches++;

      await bot.sendMessage(
        chatId,
        `🔥 *ЭТО МЭТЧ!*\n\nВы понравились друг другу с *${cp.name}*! 🎉`,
        {
          parse_mode: "Markdown",
          ...kb([
            [{ text: "💬 Написать", callback_data: `dm_${candidateId}` }],
            [{ text: "⏭ Дальше", callback_data: "sw_skip" }],
          ]),
        }
      );

      await bot.sendMessage(
        candidateId,
        `🔥 *ЭТО МЭТЧ!*\nВы понравились друг другу с *${p.name}*! 🎉`,
        {
          parse_mode: "Markdown",
          ...kb([[{ text: "💬 Написать", callback_data: `dm_${chatId}` }]]),
        }
      );

      bs.index++;
      return;
    }

    await bot.sendMessage(chatId, "❤️ Лайк!");
    try {
      const cp = getProfile(candidateId);
      if (cp.state === "idle") {
        await bot.sendMessage(candidateId, `💌 Кто-то поставил тебе ❤️!`);
      }
    } catch (e) {}
  }

  bs.index++;
  await delay(300);
  showNextCard(chatId);
}

// ═══════════════════════════════════════
// 🎭 ФЕЙК-ЧАТ v2 (С ПАМЯТЬЮ И КОНТЕКСТОМ)
// ═══════════════════════════════════════

function startFake(chatId) {
  if (fakeChatState.has(chatId)) return;

  const state = {
    active: true,
    used: [],
    lastSpeakers: [],
    online: random(8, 22),
    msgCount: 0,
    dmSent: false,
    roomSent: false,
    topicsUsed: [],
    relationsDone: [],
    currentTopic: null,
    ignoreStreak: 0,
    moodPhase: "warming",  // warming -> active -> cooling
    phaseCounter: 0,
  };

  fakeChatState.set(chatId, state);
  chatMemory.set(chatId, []);
  discussedTopics.set(chatId, new Set());
  runFake(chatId);
}

function stopFake(chatId) {
  const s = fakeChatState.get(chatId);
  if (s) {
    s.active = false;
    fakeChatState.delete(chatId);
  }
}

function pickFake(state, exclude = []) {
  let name;
  let attempts = 0;
  do {
    name = pick(fakeNames);
    attempts++;
  } while (
    (state.lastSpeakers.slice(-2).includes(name) || exclude.includes(name)) &&
    attempts < 15
  );
  state.lastSpeakers.push(name);
  if (state.lastSpeakers.length > 5) state.lastSpeakers.shift();
  return name;
}

function uniquePhrase(state, name) {
  const persona = fakePersonas[name];
  let phrase;
  let a = 0;
  do {
    phrase = pick(persona.phrases);
    a++;
  } while (state.used.includes(phrase) && a < 20);
  state.used.push(phrase);
  if (state.used.length > 15) state.used.shift();
  return phrase;
}

function fmtFake(name, text) {
  const r = Math.random();
  if (r < 0.3) return `*${name}:* ${text}`;
  if (r < 0.55) return `*${name}*\n${text}`;
  if (r < 0.7) return `*${name}* — ${text}`;
  if (r < 0.85) return `*${name}:* _${text}_`;
  return text;
}

async function sendFake(chatId, state, name, text) {
  if (!state.active) return;
  const persona = fakePersonas[name];

  try {
    await bot.sendChatAction(chatId, "typing");
    await delay(random(...persona.speed));
    if (!state.active) return;
    await bot.sendMessage(chatId, fmtFake(name, text), {
      parse_mode: "Markdown",
    });
    state.msgCount++;

    // 🧠 СОХРАНЯЕМ В ПАМЯТЬ
    saveMessage(chatId, name, text);
  } catch (e) {}
}

// ═══════════════════════════════════════
// 🧠 КОНТЕКСТНЫЙ ОТВЕТ (НОВОЕ)
// ═══════════════════════════════════════

async function contextualReply(chatId, state) {
  const last = getLastSpeakerMessage(chatId);
  if (!last) return;

  const name = pickFake(state, [last.name]);
  const text = last.text.toLowerCase();

  // ищем подходящее правило
  for (const rule of contextRules) {
    if (rule.match(text)) {
      const reply = pick(rule.replies);
      await sendFake(chatId, state, name, reply);
      return;
    }
  }

  // если ничего не подошло — общая реакция
  const persona = fakePersonas[name];
  await sendFake(chatId, state, name, pick(persona.reactions));
}

// ═══════════════════════════════════════
// 👥 ДИАЛОГ ОТНОШЕНИЙ (НОВОЕ)
// ═══════════════════════════════════════

async function relationTalk(chatId, state) {
  // выбираем пару которую ещё не использовали
  const available = relations.pairs.filter(
    (p) => !state.relationsDone.includes(p.a + p.b)
  );
  if (available.length === 0) {
    state.relationsDone = [];
    return;
  }

  const pair = pick(available);
  state.relationsDone.push(pair.a + pair.b);

  const dialogPool = relations.dialogs[pair.type];
  if (!dialogPool || dialogPool.length === 0) return;

  const dialog = pick(dialogPool);

  for (const line of dialog) {
    if (!state.active) return;

    const speaker = line.s === "a" ? pair.a : pair.b;
    const text = line.t
      .replace("{a}", pair.a)
      .replace("{b}", pair.b);

    await sendFake(chatId, state, speaker, text);
    await delay(random(1500, 3500));
  }
}

// ═══════════════════════════════════════
// 📋 ТЕМАТИЧЕСКИЙ ДИАЛОГ (НОВОЕ)
// ═══════════════════════════════════════

async function topicDialog(chatId, state) {
  const discussed = discussedTopics.get(chatId) || new Set();

  const available = liveTopics.filter(
    (t) => !discussed.has(t.trigger)
  );
  if (available.length === 0) {
    discussedTopics.set(chatId, new Set());
    return;
  }

  const topic = pick(available);
  discussed.add(topic.trigger);

  state.currentTopic = topic.trigger;

  // сколько реплик показать (не все!)
  const count = Math.min(
    topic.lines.length,
    random(3, topic.lines.length + 1)
  );

  for (let i = 0; i < count; i++) {
    if (!state.active) return;

    const name = pickFake(state);
    await sendFake(chatId, state, name, topic.lines[i]);
    await delay(random(1500, 4000));
  }

  state.currentTopic = null;
}

// ═══════════════════════════════════════
// 💭 МЫСЛЬ ВСЛУХ (НОВОЕ)
// ═══════════════════════════════════════

async function randomThought(chatId, state) {
  const name = pickFake(state);
  const thoughts = randomThoughts[name];
  if (!thoughts) return;

  const thought = pick(thoughts);
  await sendFake(chatId, state, name, thought);

  // иногда кто-то реагирует
  if (chance(0.4)) {
    await delay(random(2000, 5000));
    if (!state.active) return;
    await contextualReply(chatId, state);
  }
}

// ═══════════════════════════════════════
// ДЕЙСТВИЯ ФЕЙК-ЧАТА
// ═══════════════════════════════════════

async function fakeActionSingle(chatId, state) {
  const name = pickFake(state);
  const text = uniquePhrase(state, name);
  await sendFake(chatId, state, name, text);

  // 🧠 контекстный ответ с шансом
  if (chance(0.45)) {
    await delay(random(1500, 4000));
    await contextualReply(chatId, state);
  }
}

async function fakeActionDialog(chatId, state) {
  const dialog = pick(fakeDialogs);
  const speakers = {};
  const used = [];

  for (const line of dialog) {
    if (!(line.s in speakers)) {
      let n;
      let a = 0;
      do {
        n = pick(fakeNames);
        a++;
      } while (used.includes(n) && a < 10);
      speakers[line.s] = n;
      used.push(n);
    }
  }

  for (const line of dialog) {
    if (!state.active) return;
    await sendFake(chatId, state, speakers[line.s], line.t);
    await delay(random(1500, 3500));
  }
}

async function fakeActionChain(chatId, state) {
  const count = random(2, 4);
  for (let i = 0; i < count; i++) {
    if (!state.active) return;
    const n = pickFake(state);
    await sendFake(chatId, state, n, pick(fakePersonas[n].reactions));
    await delay(random(800, 2000));
  }
}

async function fakeActionOnline(chatId, state) {
  if (!state.active) return;
  const join = chance(0.55);
  state.online += join ? 1 : -1;
  if (state.online < 4) state.online = 4;

  const fakeName = pick([
    "user_" + random(100, 999),
    "Аноним",
    "Гость_" + random(10, 99),
  ]);
  const text = join
    ? `📥 *${fakeName}* подключился (👥 ${state.online})`
    : `📤 *${fakeName}* вышел (👥 ${state.online})`;

  try {
    await bot.sendMessage(chatId, text, { parse_mode: "Markdown" });
    saveMessage(chatId, "system", text, "system");
  } catch (e) {}

  if (join && chance(0.4)) {
    await delay(random(2000, 5000));
    if (!state.active) return;
    const n = pickFake(state);
    await sendFake(chatId, state, n, pick(fakePersonas[n].greetings));

    // кто-то здоровается в ответ
    if (chance(0.5)) {
      await delay(random(1000, 2500));
      if (!state.active) return;
      const n2 = pickFake(state, [n]);
      await sendFake(chatId, state, n2, pick(["👋", "привет", "ку"]));
    }
  }
}

async function fakeActionChaos(chatId, state) {
  if (!state.active) return;

  const events = [
    // ошибка
    async () => {
      const n = pickFake(state);
      await sendFake(chatId, state, n, "ой не тот чат");
      await delay(1500);
      if (state.active) await sendFake(chatId, state, n, "извините 😅");
      // кто-то комментирует
      if (chance(0.4)) {
        await delay(2000);
        if (!state.active) return;
        const n2 = pickFake(state, [n]);
        await sendFake(chatId, state, n2, pick(["бывает 😄", "ахах", "ничего страшного"]));
      }
    },

    // многоточие
    async () => {
      const n = pickFake(state);
      await sendFake(chatId, state, n, "...");
      if (chance(0.3)) {
        await delay(3000);
        if (!state.active) return;
        const n2 = pickFake(state, [n]);
        await sendFake(chatId, state, n2, "чего молчишь?");
        await delay(2000);
        if (!state.active) return;
        await sendFake(chatId, state, n, "думаю");
      }
    },

    // эмоция
    async () => {
      const n = pickFake(state);
      const emotions = ["😂😂😂", "🤔", "💀", "😳", "🤡", "😭", "🫠"];
      await sendFake(chatId, state, n, pick(emotions));
    },

    // "что пропустил"
    async () => {
      const n = pickFake(state);
      await sendFake(chatId, state, n, "что я пропустил?");
      await delay(2500);
      if (!state.active) return;
      const n2 = pickFake(state, [n]);

      // КОНТЕКСТ — смотрим память
      const history = getLastMessages(chatId, 5);
      if (history.length > 2) {
        await sendFake(
          chatId,
          state,
          n2,
          `да тут ${pick(["обсуждали", "говорили про", "болтали о"])} ${pick(["всякое", "разное", "ерунду", "жизнь"])}`
        );
      } else {
        await sendFake(chatId, state, n2, "ничего особо");
      }
    },

    // голосовое
    async () => {
      const n = pickFake(state);
      await sendFake(
        chatId,
        state,
        n,
        "🎤 [голосовое 0:" + random(3, 45) + "]"
      );
      await delay(2500);
      if (!state.active) return;
      const n2 = pickFake(state, [n]);
      await sendFake(
        chatId,
        state,
        n2,
        pick(["перескажи текстом", "голосовые зло", "потом послушаю", "не могу слушать сейчас"])
      );
    },

    // уход и возврат
    async () => {
      const n = pickFake(state);
      await sendFake(chatId, state, n, pick(["всё, я ушёл", "ладно пока", "я пошёл"]));
      await delay(random(10000, 20000));
      if (!state.active) return;
      await sendFake(chatId, state, n, pick(["ладно вернулся", "я опять тут", "не смог уйти 😅"]));
      await delay(1000);
      if (!state.active) return;
      const n2 = pickFake(state, [n]);
      await sendFake(chatId, state, n2, pick(["быстро ты", "знал", "😂", "классика"]));
    },

    // мини-спор
    async () => {
      const n1 = pickFake(state);
      const n2 = pickFake(state, [n1]);
      await sendFake(chatId, state, n1, "не согласен");
      await delay(1500);
      if (!state.active) return;
      await sendFake(chatId, state, n2, "а я считаю что прав");
      await delay(2000);
      if (!state.active) return;

      // третий вмешивается
      if (chance(0.5)) {
        const n3 = pickFake(state, [n1, n2]);
        await sendFake(
          chatId,
          state,
          n3,
          pick(["не ссорьтесь", "оба правы", "ребят хватит", "🍿"])
        );
        await delay(1500);
        if (!state.active) return;
      }

      await sendFake(chatId, state, n1, pick(["ну ладно", "проехали", "мир"]));
    },

    // жалоба на баг
    async () => {
      const n = pickFake(state);
      await sendFake(
        chatId,
        state,
        n,
        pick([
          "у меня сообщения не отправляются",
          "это только у меня лагает?",
          "чёт чат тупит",
          "подождите перезайду",
        ])
      );
      if (chance(0.5)) {
        await delay(2000);
        if (!state.active) return;
        const n2 = pickFake(state, [n]);
        await sendFake(chatId, state, n2, pick(["у меня норм", "тоже лагает", "перезагрузи"]));
      }
    },

    // реакция на своё же
    async () => {
      const n = pickFake(state);
      await sendFake(chatId, state, n, "ой я не то хотел сказать");
      await delay(1000);
      if (!state.active) return;
      await sendFake(chatId, state, n, "ладно забейте");
    },
  ];

  await pick(events)();
}

async function fakeActionRoom(chatId, state) {
  const template = pick(fakeRoomInvites);
  const n = pickFake(state);

  for (const line of template) {
    if (!state.active) return;
    await sendFake(chatId, state, n, line);
    await delay(random(1500, 3000));
  }

  await delay(random(2000, 4000));
  if (!state.active) return;
  const n2 = pickFake(state, [n]);
  await sendFake(chatId, state, n2, pick(["интересно", "скинь ссылку", "го", "может быть"]));

  // ещё реакция
  if (chance(0.5)) {
    await delay(random(1500, 3000));
    if (!state.active) return;
    const n3 = pickFake(state, [n, n2]);
    await sendFake(chatId, state, n3, pick(["я бы зашёл", "подумаю", "а зачем?"]));
  }

  state.roomSent = true;
}

async function fakeActionDM(chatId, state) {
  const template = pick(fakeDMs);
  const n = pickFake(state);

  try {
    await bot.sendMessage(chatId, `💬 *${n}* ${template.intro}:`, {
      parse_mode: "Markdown",
    });
    saveMessage(chatId, n, `[лс] ${template.intro}`, "dm");

    await delay(random(1500, 3000));
    if (!state.active) return;

    const line = pick(template.lines);
    await bot.sendMessage(chatId, `┃ _от *${n}*:_\n┃ ${line}`, {
      parse_mode: "Markdown",
    });
    saveMessage(chatId, n, line, "dm");

    if (chance(0.6)) {
      await delay(random(6000, 12000));
      if (!state.active) return;
      const followUp = pick([
        "ну чё, ответишь?)",
        "не игнорь 😄",
        "ладно потом",
        "если что я тут",
        "может позже напишешь?",
      ]);
      await bot.sendMessage(chatId, `┃ _от *${n}*:_\n┃ ${followUp}`, {
        parse_mode: "Markdown",
      });
      saveMessage(chatId, n, followUp, "dm");
    }
  } catch (e) {}

  state.dmSent = true;
}

// ═══════════════════════════════════════
// 🔄 ГЛАВНЫЙ ЦИКЛ ФЕЙК-ЧАТА v2
// ═══════════════════════════════════════

async function runFake(chatId) {
  const state = fakeChatState.get(chatId);
  if (!state) return;

  await delay(random(2000, 5000));

  // вступительное сообщение
  if (state.active) {
    const n = pickFake(state);
    await sendFake(chatId, state, n, pick(fakePersonas[n].greetings));
    await delay(random(1500, 3000));
  }

  while (state.active) {
    state.phaseCounter++;

    // смена фазы
    if (state.phaseCounter > 5 && state.moodPhase === "warming") {
      state.moodPhase = "active";
    }
    if (state.phaseCounter > 20 && state.moodPhase === "active") {
      state.moodPhase = "cooling";
    }
    if (state.phaseCounter > 30) {
      state.moodPhase = "active";
      state.phaseCounter = 5;
    }

    // ═══════════════════════════════════
    // 🔇 ИГНОР / ТИШИНА (НОВОЕ)
    // ═══════════════════════════════════

    if (chance(0.15)) {
      state.ignoreStreak++;

      // длинная тишина
      const silence = random(12000, 35000);
      await delay(silence);
      if (!state.active) break;

      // после тишины — реакция
      if (state.ignoreStreak >= 2) {
        if (chance(0.7)) {
          const n = pickFake(state);
          const silenceReacts = [
            "тишина", "все уснули?", "ау",
            "куда все делись?", "эй", "народ?",
            "чего молчим?", "пишите хоть что-то",
          ];
          await sendFake(chatId, state, n, pick(silenceReacts));

          // кто-то отвечает
          if (chance(0.6)) {
            await delay(random(2000, 4000));
            if (!state.active) break;
            const n2 = pickFake(state, [n]);
            await sendFake(
              chatId,
              state,
              n2,
              pick(["тут", "я живой", "не сплю", "читаю"])
            );
          }
        }
        state.ignoreStreak = 0;
      }
      continue;
    }

    state.ignoreStreak = 0;

    // ═══════════════════════════════════
    // ПАУЗА
    // ═══════════════════════════════════

    const pauseBase =
      state.moodPhase === "active"
        ? random(3000, 8000)
        : state.moodPhase === "warming"
          ? random(5000, 12000)
          : random(8000, 18000);

    await delay(pauseBase);
    if (!state.active) break;

    // ═══════════════════════════════════
    // ВЫБОР ДЕЙСТВИЯ (с весами по фазе)
    // ═══════════════════════════════════

    const roll = Math.random();
    const mc = state.msgCount;

    if (roll < 0.22) {
      // одиночное сообщение с контекстным ответом
      await fakeActionSingle(chatId, state);
    } else if (roll < 0.35) {
      // мини-диалог
      await fakeActionDialog(chatId, state);
    } else if (roll < 0.48) {
      // 📋 ТЕМАТИЧЕСКИЙ ДИАЛОГ (НОВОЕ)
      await topicDialog(chatId, state);
    } else if (roll < 0.58) {
      // 👥 ДИАЛОГ ОТНОШЕНИЙ (НОВОЕ)
      await relationTalk(chatId, state);
    } else if (roll < 0.65) {
      // 💭 МЫСЛЬ ВСЛУХ (НОВОЕ)
      await randomThought(chatId, state);
    } else if (roll < 0.72) {
      // цепочка реакций
      await fakeActionChain(chatId, state);
    } else if (roll < 0.8) {
      // вход/выход
      await fakeActionOnline(chatId, state);
    } else if (roll < 0.9) {
      // хаос
      await fakeActionChaos(chatId, state);
    } else if (roll < 0.94 && mc > 12 && !state.roomSent) {
      // приглашение
      await fakeActionRoom(chatId, state);
    } else if (mc > 8 && !state.dmSent && chance(0.5)) {
      // лс
      await fakeActionDM(chatId, state);
    } else {
      // 💭 мысль или одиночное
      if (chance(0.5)) {
        await randomThought(chatId, state);
      } else {
        await fakeActionSingle(chatId, state);
      }
    }

    // ═══════════════════════════════════
    // 🧠 ЭФФЕКТ «ЖИВЫХ ПЕРСОНАЖЕЙ» (НОВОЕ)
    // ═══════════════════════════════════

    // иногда кто-то комментирует атмосферу
    if (chance(0.08)) {
      await delay(random(3000, 6000));
      if (!state.active) break;
      const n = pickFake(state);
      const mood = getChatMood(chatId);

      const moodComments = {
        funny: [
          "ору с вас 😂", "вы лучшие", "давно так не смеялся",
          "чат огонь сегодня", "😂😂😂",
        ],
        curious: [
          "сколько вопросов", "мы тут как на викторине",
          "любопытный чат", "интересно тут",
        ],
        neutral: [
          "что-то чат сегодня странный",
          "ну ничего, бывает и тише",
          "нормальный вечер",
          "спокойно тут",
          "уютный чатик",
        ],
      };

      await sendFake(
        chatId,
        state,
        n,
        pick(moodComments[mood] || moodComments.neutral)
      );
    }

    // случайная мета-реакция на количество сообщений
    if (mc > 0 && mc % 15 === 0 && chance(0.5)) {
      await delay(random(2000, 5000));
      if (!state.active) break;
      const n = pickFake(state);
      await sendFake(
        chatId,
        state,
        n,
        pick([
          "ого сколько мы тут наболтали",
          "активный чат сегодня",
          "давно так не общался",
          "залипательный чат",
        ])
      );
    }
  }
}

// ═══════════════════════════════════════
// РЕАКЦИЯ НА ПОЛЬЗОВАТЕЛЯ v2 (НОВОЕ)
// ═══════════════════════════════════════

async function fakeReactToUser(chatId, userName, userText) {
  const state = fakeChatState.get(chatId);
  if (!state || !state.active) return;

  // сохраняем в память
  saveMessage(chatId, userName, userText || "", "user");

  // 🔇 ИГНОР — иногда никто не отвечает
  if (chance(0.15)) {
    await delay(random(8000, 20000));
    if (!state.active) return;

    // но потом кто-то может сказать
    if (chance(0.5)) {
      const n = pickFake(state);
      await sendFake(
        chatId,
        state,
        n,
        pick([
          `кстати ${userName}, ты что-то писал?`,
          "сорри не заметил",
          "о, пропустил сообщение",
        ])
      );
    }
    return;
  }

  await delay(random(1500, 5000));
  if (!state.active) return;

  const msgCount = state.msgCount;

  // ═══════════════════════════════════
  // КОНТЕКСТНАЯ РЕАКЦИЯ НА ТЕКСТ ПОЛЬЗОВАТЕЛЯ
  // ═══════════════════════════════════

  if (userText) {
    const lowerText = userText.toLowerCase();

    // проверяем контекстные правила
    for (const rule of contextRules) {
      if (rule.match(lowerText)) {
        const n = pickFake(state);
        await sendFake(chatId, state, n, pick(rule.replies));

        // цепочка
        if (chance(0.4)) {
          await delay(random(1500, 3000));
          if (!state.active) return;
          const n2 = pickFake(state, [n]);
          await sendFake(chatId, state, n2, pick(fakePersonas[n2].reactions));
        }
        return;
      }
    }
  }

  // ═══════════════════════════════════
  // ОБЩИЕ РЕАКЦИИ НА ПОЛЬЗОВАТЕЛЯ
  // ═══════════════════════════════════

  const isFirst = msgCount < 3;
  const n = pickFake(state);

  if (isFirst) {
    // первое сообщение
    const firstReactions = [
      `о, новенький`,
      `привет ${userName}!`,
      `${userName}, здарова`,
      `${userName}? первый раз тут?`,
      `о, ${userName} зашёл`,
      `${userName} 👋`,
      `добро пожаловать ${userName}`,
    ];

    await sendFake(chatId, state, n, pick(firstReactions));

    // цепочка приветствий
    if (chance(0.6)) {
      await delay(random(1500, 3000));
      if (!state.active) return;
      const n2 = pickFake(state, [n]);
      await sendFake(chatId, state, n2, pick(["👋", "ку", "приветик", "хай"]));
    }

    if (chance(0.3)) {
      await delay(random(1500, 2500));
      if (!state.active) return;
      const n3 = pickFake(state, [n]);
      await sendFake(chatId, state, n3, pick(["ещё один", "ура народ", "здарова"]));
    }
  } else {
    // обычная реакция — зависит от ситуации
    const generalReactions = [
      `согласен с ${userName}`,
      `${userName}, а ты чё думаешь?`,
      `${userName}, расскажи о себе`,
      `а ${userName} молчит 😄`,
      `${userName}, ты откуда?`,
      `ну ${userName} прав`,
      `${userName}, интересная мысль`,
      `${userName} 💪`,
      `${userName}, не пропадай`,
      `как тебе тут, ${userName}?`,
    ];

    await sendFake(chatId, state, n, pick(generalReactions));

    // иногда цепочка обсуждения
    if (chance(0.35)) {
      await delay(random(2000, 4000));
      if (!state.active) return;
      const n2 = pickFake(state, [n]);
      await sendFake(
        chatId,
        state,
        n2,
        pick(["согласен", "ну да", "не знаю", "может быть", "🤔"])
      );
    }

    // иногда персонаж обращается лично
    if (chance(0.2)) {
      await delay(random(3000, 6000));
      if (!state.active) return;
      const n3 = pickFake(state, [n]);
      await sendFake(
        chatId,
        state,
        n3,
        pick([
          `${userName}, а давай в лс?`,
          `${userName}, ты интересный`,
          `${userName}, добавь меня`,
          `кстати ${userName}, мы вроде знакомы?`,
        ])
      );
    }
  }
}

// ═══════════════════════════════════════
// CALLBACK (кнопки)
// ═══════════════════════════════════════

bot.on("callback_query", async (q) => {
  const chatId = q.message.chat.id;
  const data = q.data;
  const p = getProfile(chatId);

  try {
    await bot.answerCallbackQuery(q.id);
  } catch (e) {}

  if (data === "menu") return showMenu(chatId);
  if (data === "profile") return showProfile(chatId);
  if (data === "search") return startSearch(chatId);
  if (data === "cancel_search") return cancelSearch(chatId);
  if (data === "tinder") return startTinder(chatId);
  if (data === "sw_like") return handleSwipe(chatId, "like");
  if (data === "sw_skip") return handleSwipe(chatId, "skip");

  if (data === "sw_exit") {
    browsingState.delete(chatId);
    p.state = "idle";
    return showMenu(chatId);
  }

  if (data === "chat_like") {
    const partnerId = activeChats.get(chatId);
    if (!partnerId) return;
    if (!userLikes.has(chatId)) userLikes.set(chatId, new Set());
    userLikes.get(chatId).add(partnerId);
    p.stats.likes++;

    const theirLikes = userLikes.get(partnerId);
    if (theirLikes && theirLikes.has(chatId)) {
      if (!userMatches.has(chatId)) userMatches.set(chatId, new Set());
      if (!userMatches.has(partnerId)) userMatches.set(partnerId, new Set());
      userMatches.get(chatId).add(partnerId);
      userMatches.get(partnerId).add(chatId);
      p.stats.matches++;
      getProfile(partnerId).stats.matches++;

      await bot.sendMessage(chatId, "🔥 *Взаимный лайк!*", { parse_mode: "Markdown" });
      await bot.sendMessage(partnerId, "🔥 *Взаимный лайк!*", { parse_mode: "Markdown" });
    } else {
      await bot.sendMessage(chatId, "❤️ Лайк отправлен!");
      try {
        await bot.sendMessage(partnerId, "💌 Собеседник поставил тебе ❤️");
      } catch (e) {}
    }
    return;
  }

  if (data === "chat_next") {
    await endChat(chatId, "next");
    return startSearch(chatId);
  }

  if (data === "chat_end") return endChat(chatId, "end");

  if (data.startsWith("dm_")) {
    const partnerId = parseInt(data.replace("dm_", ""));
    const pp = getProfile(partnerId);
    if (!pp || pp.state === "in_chat" || activeChats.has(partnerId)) {
      return bot.sendMessage(chatId, "😔 Этот человек сейчас занят.");
    }
    browsingState.delete(chatId);
    browsingState.delete(partnerId);
    stopFake(chatId);
    stopFake(partnerId);
    for (let i = searchQueue.length - 1; i >= 0; i--) {
      if (searchQueue[i].userId === chatId || searchQueue[i].userId === partnerId) {
        searchQueue.splice(i, 1);
      }
    }
    return connectPair(chatId, partnerId);
  }

  if (data === "ed_name") {
    p.state = "ed_name";
    return bot.sendMessage(chatId, "✏️ Введи новое имя:");
  }
  if (data === "ed_age") {
    p.state = "ed_age";
    return bot.sendMessage(chatId, "📅 Введи возраст:");
  }
  if (data === "ed_bio") {
    p.state = "ed_bio";
    return bot.sendMessage(chatId, "📝 Напиши о себе (до 200 символов):");
  }
  if (data === "ed_gender") {
    return bot.sendMessage(chatId, "👤 Выбери пол:", genderKb("eg"));
  }
  if (data === "ed_interests") {
    return bot.sendMessage(chatId, "🏷 Выбери интересы:", interestsKb(p.interests));
  }
  if (data === "ed_photo") {
    p.state = "ed_photo";
    return bot.sendMessage(chatId, "📸 Отправь фото:");
  }

  if (data.startsWith("sg_")) {
    p.gender = data.replace("sg_", "");
    p.state = "s_interests";
    return bot.sendMessage(
      chatId,
      "🏷 *Выбери свои интересы* (можно несколько):",
      { parse_mode: "Markdown", ...interestsKb(p.interests) }
    );
  }

  if (data.startsWith("eg_")) {
    p.gender = data.replace("eg_", "");
    p.state = "idle";
    await bot.sendMessage(chatId, `✅ Пол: ${GENDERS[p.gender]}`);
    return showProfile(chatId);
  }

  if (data.startsWith("int_") && data !== "int_done") {
    const key = data.replace("int_", "");
    const idx = p.interests.indexOf(key);
    if (idx === -1) p.interests.push(key);
    else p.interests.splice(idx, 1);
    try {
      await bot.editMessageReplyMarkup(
        interestsKb(p.interests).reply_markup,
        { chat_id: chatId, message_id: q.message.message_id }
      );
    } catch (e) {}
    return;
  }

  if (data === "int_done") {
    if (p.state === "s_interests") {
      p.state = "s_bio";
      return bot.sendMessage(chatId, "📝 *Расскажи о себе* (или нажми /skip):", {
        parse_mode: "Markdown",
      });
    }
    p.state = "idle";
    await bot.sendMessage(chatId, "✅ Интересы обновлены!");
    return showProfile(chatId);
  }

  if (data === "settings") {
    return bot.sendMessage(chatId, "⚙️ *Настройки поиска:*", {
      parse_mode: "Markdown",
      ...settingsKb(p),
    });
  }

  if (data === "set_gpref") {
    return bot.sendMessage(
      chatId,
      "🎯 Кого ищем?",
      kb([
        [{ text: "👨 Парней", callback_data: "gp_male" }],
        [{ text: "👩 Девушек", callback_data: "gp_female" }],
        [{ text: "🌈 Всех", callback_data: "gp_any" }],
      ])
    );
  }

  if (data.startsWith("gp_")) {
    p.settings.genderPref = data.replace("gp_", "");
    return bot.sendMessage(chatId, "✅ Сохранено!", settingsKb(p));
  }

  if (data === "set_amin") {
    p.state = "set_amin";
    return bot.sendMessage(chatId, `📅 Мин. возраст (сейчас: ${p.settings.ageMin}):`);
  }
  if (data === "set_amax") {
    p.state = "set_amax";
    return bot.sendMessage(chatId, `📅 Макс. возраст (сейчас: ${p.settings.ageMax}):`);
  }

  if (data === "set_mood") {
    return bot.sendMessage(
      chatId,
      "🎭 Настроение?",
      kb([
        [{ text: "💬 Поболтать", callback_data: "mood_talk" }],
        [{ text: "😏 Флирт", callback_data: "mood_flirt" }],
        [{ text: "🤝 Дружба", callback_data: "mood_friends" }],
        [{ text: "😴 Скучно", callback_data: "mood_bored" }],
      ])
    );
  }

  if (data.startsWith("mood_")) {
    p.mood = data.replace("mood_", "");
    return bot.sendMessage(chatId, `✅ Настроение: ${MOODS[p.mood]}`);
  }
});

// ═══════════════════════════════════════
// СООБЩЕНИЯ
// ═══════════════════════════════════════

bot.on("message", async (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;

  if (text === "/start") {
    const p = getProfile(chatId);
    if (p.state === "in_chat") await endChat(chatId, "end");
    if (p.state === "searching") await cancelSearch(chatId);
    stopFake(chatId);
    browsingState.delete(chatId);
    if (!isComplete(p)) return startSetup(chatId);
    return showMenu(chatId);
  }

  if (text === "/stop") {
    const p = getProfile(chatId);
    if (p.state === "in_chat") await endChat(chatId, "end");
    if (p.state === "searching") await cancelSearch(chatId);
    stopFake(chatId);
    browsingState.delete(chatId);
    return showMenu(chatId);
  }

  if (text === "/profile") return showProfile(chatId);
  if (text === "/search") return startSearch(chatId);

  if (text === "/skip") {
    const p = getProfile(chatId);
    if (p.state === "s_bio") {
      p.bio = null;
      p.state = "idle";
      await bot.sendMessage(chatId, "🎉 *Профиль создан!*\n\n" + formatCard(p, true), {
        parse_mode: "Markdown",
      });
      await delay(1000);
      return showMenu(chatId);
    }
    return;
  }

  if (text && text.startsWith("/")) return;

  const p = getProfile(chatId);

  const inputStates = [
    "s_name", "s_age", "s_bio",
    "ed_name", "ed_age", "ed_bio",
    "set_amin", "set_amax",
  ];

  if (inputStates.includes(p.state) && text) {
    return handleSetup(chatId, text);
  }

  if (p.state === "ed_photo" && msg.photo) {
    p.photo = msg.photo[msg.photo.length - 1].file_id;
    p.state = "idle";
    await bot.sendMessage(chatId, "✅ Фото обновлено!");
    return showProfile(chatId);
  }

  if (p.state === "in_chat" && activeChats.has(chatId)) {
    return forwardMsg(chatId, msg);
  }

  if (p.state === "searching") {
    const userName = msg.from.first_name || "друг";
    return fakeReactToUser(chatId, userName, text);
  }
});

// ═══════════════════════════════════════
// ОШИБКИ
// ═══════════════════════════════════════

bot.on("polling_error", (e) => console.error("Poll:", e.code));
process.on("unhandledRejection", (r) => console.error("Err:", r));

console.log("🚀 ЕстьКто v2 — бот запущен!");