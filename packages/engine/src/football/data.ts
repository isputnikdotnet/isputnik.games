// What generated names are made of. Every club, ground and person in a world
// is fictional: towns are built from two made-up parts, and a town that comes
// out as a real club's home is thrown away (REAL_TOWNS).

/** Name parts as [en, ru]. A town is a stem and a root: "Ash" + "ford". */
export const TOWN_STEMS: readonly [string, string][] = [
  ["Ash", "Эш"], ["Bram", "Брам"], ["Carl", "Карл"], ["Clay", "Клей"], ["Dun", "Дан"],
  ["Elm", "Элм"], ["Fair", "Фэр"], ["Glen", "Глен"], ["Hart", "Харт"], ["Holm", "Холм"],
  ["Kings", "Кингс"], ["Lang", "Ланг"], ["Mill", "Милл"], ["Oak", "Оук"], ["Pen", "Пен"],
  ["Ray", "Рей"], ["Rid", "Рид"], ["Stan", "Стан"], ["Thorn", "Торн"], ["Whit", "Уит"],
  ["Wex", "Векс"], ["Mor", "Мор"], ["Bel", "Бел"], ["Cran", "Крэн"], ["Fern", "Ферн"],
  ["Gold", "Голд"], ["Hol", "Хол"], ["Lyn", "Лин"], ["Marsh", "Марш"], ["Red", "Ред"],
  ["Sel", "Сел"], ["Sil", "Сил"], ["Tarn", "Тарн"], ["Wynd", "Уинд"], ["Ald", "Олд"],
  ["North", "Норт"], ["South", "Саут"], ["East", "Ист"], ["West", "Вест"], ["Brack", "Брак"],
  ["Cold", "Колд"], ["Har", "Хар"], ["Lock", "Лок"], ["Nether", "Незер"], ["Quarry", "Куорри"]
];

export const TOWN_ROOTS: readonly [string, string][] = [
  ["bridge", "бридж"], ["ford", "форд"], ["field", "филд"], ["ham", "хэм"], ["ton", "тон"],
  ["wick", "уик"], ["worth", "уорт"], ["borough", "боро"], ["mouth", "мут"], ["ley", "ли"],
  ["combe", "кум"], ["stead", "стед"], ["port", "порт"], ["minster", "минстер"], ["dale", "дейл"],
  ["mere", "мир"], ["wood", "вуд"], ["gate", "гейт"], ["haven", "хейвен"], ["brook", "брук"],
  ["by", "би"], ["thorpe", "торп"], ["chester", "честер"], ["well", "уэлл"]
];

/** Club suffixes as [en, ru]. "FC" is written before the town in Russian. */
export const CLUB_SUFFIXES: readonly [string, string][] = [
  ["Town", "Таун"], ["United", "Юнайтед"], ["City", "Сити"], ["Rovers", "Роверс"],
  ["Athletic", "Атлетик"], ["Albion", "Альбион"], ["Wanderers", "Уондерерс"],
  ["Rangers", "Рейнджерс"], ["County", "Каунти"], ["FC", "ФК"]
];

/** Ground names as [en, ru] with {stem} and {town} to fill in. */
export const GROUND_PATTERNS: readonly [string, string][] = [
  ["{town} Park", "{town} Парк"], ["{stem} Road", "{stem} Роуд"], ["{stem} Lane", "{stem} Лейн"],
  ["The {stem} Ground", "{stem} Граунд"], ["{town} Arena", "{town} Арена"],
  ["{stem} Meadow", "{stem} Медоу"], ["Victoria {stem}", "Виктория {stem}"]
];

/** Homes of real English league and well-known non-league clubs: a generated
 *  town that matches one is drawn again. Lower case. */
export const REAL_TOWNS: ReadonlySet<string> = new Set([
  "accrington", "aldershot", "ashford", "barnsley", "barrow", "birmingham", "blackburn", "blackpool",
  "bolton", "boston", "bournemouth", "bradford", "brentford", "brighton", "bristol", "bromley",
  "burnley", "burton", "bury", "cambridge", "cardiff", "carlisle", "charlton", "chelsea",
  "cheltenham", "chesterfield", "colchester", "coventry", "crawley", "crewe", "dagenham", "derby",
  "doncaster", "everton", "exeter", "fleetwood", "fulham", "gillingham", "grimsby", "halifax",
  "harrogate", "hartlepool", "hereford", "huddersfield", "hull", "ipswich", "kidderminster",
  "leeds", "leicester", "leyton", "lincoln", "liverpool", "luton", "macclesfield", "manchester",
  "mansfield", "middlesbrough", "millwall", "morecambe", "newcastle", "newport", "northampton",
  "norwich", "nottingham", "oldham", "oxford", "peterborough", "plymouth", "portsmouth", "preston",
  "reading", "rochdale", "rotherham", "salford", "scunthorpe", "sheffield", "shrewsbury",
  "southampton", "southend", "stevenage", "stockport", "stoke", "sunderland", "sutton", "swansea",
  "swindon", "torquay", "tottenham", "tranmere", "walsall", "watford", "wigan", "wimbledon",
  "woking", "wolverhampton", "wrexham", "wycombe", "yeovil", "kingston", "stamford", "whitby",
  "eastleigh", "maidstone", "dartford", "welling", "hampton", "fairford", "redbridge", "millbrook"
]);

export interface NamePool {
  first: readonly string[];
  last: readonly string[];
}

/** Every nationality an imported player or manager may carry: FIFA's three-letter
 *  codes (roster.ts). Generated people come only from NATIONALITIES below, the
 *  countries the game has names for. */
export const NATIONS: readonly string[] = [
  "AFG", "ALB", "ALG", "AND", "ANG", "ARG", "ARM", "ATG", "AUS", "AUT", "AZE", "BAN", "BDI", "BEL",
  "BEN", "BER", "BFA", "BIH", "BLR", "BOL", "BRA", "BRB", "BUL", "CAN", "CGO", "CHA", "CHI", "CHN",
  "CIV", "CMR", "COD", "COL", "COM", "CPV", "CRC", "CRO", "CTA", "CUB", "CUW", "CYP", "CZE", "DEN",
  "DOM", "ECU", "EGY", "ENG", "EQG", "ESP", "EST", "FIN", "FRA", "FRO", "GAB", "GAM", "GEO", "GER",
  "GHA", "GIB", "GNB", "GRE", "GRN", "GUA", "GUI", "GUY", "HAI", "HKG", "HON", "HUN", "IDN", "IND",
  "IRL", "IRN", "IRQ", "ISL", "ISR", "ITA", "JAM", "JOR", "JPN", "KEN", "KOR", "KSA", "KVX", "LBN",
  "LBR", "LBY", "LCA", "LIE", "LTU", "LUX", "LVA", "MAD", "MAR", "MAS", "MDA", "MEX", "MKD", "MLI",
  "MLT", "MNE", "MOZ", "MSR", "MTN", "MWI", "NAM", "NCL", "NED", "NGA", "NIG", "NIR", "NOR", "NZL",
  "PAK", "PAN", "PAR", "PER", "PHI", "PLE", "POL", "POR", "PUR", "QAT", "ROU", "RSA", "RUS", "RWA",
  "SCO", "SEN", "SKN", "SLE", "SLV", "SOM", "SRB", "SRI", "SUI", "SUR", "SVK", "SVN", "SWE", "SYR",
  "TAN", "THA", "TJK", "TOG", "TPE", "TRI", "TUN", "TUR", "UAE", "UGA", "UKR", "URU", "USA", "UZB",
  "VAN", "VEN", "WAL", "YEM", "ZAM", "ZIM"
];

/** Nationality code → names; ENG is most of a world, the rest a sprinkling. */
export const NATIONALITIES: Record<string, { weight: number; names: NamePool }> = {
  ENG: {
    weight: 52,
    names: {
      first: ["Jack", "Harry", "Tom", "James", "Ben", "Sam", "Luke", "Ryan", "Callum", "Josh", "Dan",
        "Lewis", "Jordan", "Kyle", "Nathan", "Liam", "Owen", "Alfie", "Charlie", "George", "Oli",
        "Joe", "Adam", "Matt", "Connor", "Elliot", "Reece", "Jamie", "Theo", "Mason", "Ethan", "Max"],
      last: ["Reeves", "Coles", "Barlow", "Morton", "Harker", "Radcliffe", "Penfold", "Dunne", "Finney",
        "Carter", "Ellis", "Pike", "Clarke", "Howarth", "Yardley", "Bennett", "Foley", "Street",
        "Ashton", "Bright", "Walters", "Granger", "Price", "Collins", "Baker", "Hughes", "Moran",
        "Lewis", "Parkes", "Dawson", "Hart", "Mendes", "Taylor", "Hill", "Adams", "Grant", "Vale",
        "Whitfield", "Shaw", "Knight", "Fletcher", "Holt", "Webb", "Lowe", "Booth", "Rowe", "Marsh"]
    }
  },
  SCO: { weight: 7, names: {
    first: ["Callum", "Euan", "Fraser", "Angus", "Ross", "Craig", "Scott", "Ewan", "Lachlan", "Robbie"],
    last: ["McLeod", "Fraser", "Campbell", "Murray", "Reid", "Ross", "Grieve", "Docherty", "Baird", "Kerr"]
  } },
  WAL: { weight: 5, names: {
    first: ["Rhys", "Dylan", "Gareth", "Ieuan", "Owain", "Aled", "Tomos", "Gethin"],
    last: ["Evans", "Price", "Jenkins", "Pritchard", "Rees", "Vaughan", "Morgan", "Powell"]
  } },
  IRL: { weight: 6, names: {
    first: ["Cian", "Darragh", "Sean", "Ciaran", "Eoin", "Conor", "Niall", "Padraig"],
    last: ["Byrne", "O'Neill", "Brennan", "Kavanagh", "Doyle", "Keane", "Flood", "Duggan"]
  } },
  FRA: { weight: 5, names: {
    first: ["Hugo", "Lucas", "Mathis", "Théo", "Enzo", "Bastien", "Rémi", "Yanis"],
    last: ["Durand", "Lefèvre", "Moreau", "Girard", "Rousseau", "Fontaine", "Chevalier", "Marchand"]
  } },
  ESP: { weight: 4, names: {
    first: ["Pablo", "Álvaro", "Diego", "Iker", "Sergio", "Marcos", "Rubén", "Adrián"],
    last: ["Ortega", "Navarro", "Molina", "Serrano", "Castillo", "Herrera", "Vidal", "Prieto"]
  } },
  NED: { weight: 4, names: {
    first: ["Daan", "Sem", "Thijs", "Bram", "Jesse", "Ruben", "Niek", "Stijn"],
    last: ["de Vries", "Bakker", "Visser", "Smit", "Mulder", "de Boer", "Brouwer", "Vos"]
  } },
  NGA: { weight: 5, names: {
    first: ["Chidi", "Emeka", "Tunde", "Femi", "Ifeanyi", "Segun", "Obinna", "Kelechi"],
    last: ["Okafor", "Adeyemi", "Nwosu", "Balogun", "Eze", "Okonkwo", "Adebayo", "Uche"]
  } },
  BRA: { weight: 4, names: {
    first: ["Thiago", "Rafael", "Gabriel", "Mateus", "Vinícius", "Caio", "Bruno", "Felipe"],
    last: ["Souza", "Lima", "Carvalho", "Ribeiro", "Barbosa", "Rocha", "Teixeira", "Moura"]
  } },
  RUS: { weight: 4, names: {
    first: ["Artyom", "Dmitri", "Ivan", "Nikita", "Kirill", "Maxim", "Egor", "Sergei"],
    last: ["Volkov", "Smirnov", "Morozov", "Lebedev", "Sokolov", "Orlov", "Belov", "Zaitsev"]
  } },
  POR: { weight: 2, names: {
    first: ["Tiago", "Rui", "Nuno", "Duarte", "Gonçalo", "Henrique"],
    last: ["Ferreira", "Pinto", "Correia", "Mendonça", "Tavares", "Antunes"]
  } },
  GER: { weight: 2, names: {
    first: ["Lukas", "Jonas", "Felix", "Niklas", "Moritz", "Tobias"],
    last: ["Becker", "Krüger", "Hoffmann", "Schreiber", "Vogel", "Neumann"]
  } }
};

/** Crest and kit colours. */
export const COLOURS: readonly string[] = [
  "#c8102e", "#1d428a", "#0b6e4f", "#f2a900", "#5b2c83", "#111111", "#ffffff", "#7a263a",
  "#6cabdd", "#e35205", "#00543c", "#fdb913", "#132257", "#a7a8aa", "#003b8f", "#9b1b30"
];
