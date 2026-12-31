export type PageId =
  | "home"
  | "about"
  | "courses"
  | "admission"
  | "activities"
  | "gallery"
  | "donate"
  | "sadqa"
  | "dawat"
  | "contact";

export type NavOpts = { program?: string; purpose?: string };
export type Navigate = (id: PageId, opts?: NavOpts) => void;

export const NAV: { id: PageId; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "courses", label: "Courses" },
  { id: "admission", label: "Admission" },
  { id: "activities", label: "Activities" },
  { id: "gallery", label: "Gallery" },
  { id: "donate", label: "Donate" },
  { id: "sadqa", label: "Sadqa Box" },
  { id: "dawat", label: "Dawat" },
  { id: "contact", label: "Contact" },
];

/* ------------------------------------------------------------------ */
/*  Real institution data                                              */
/* ------------------------------------------------------------------ */
export const ORG = {
  name: "Darul Uloom Razvia Lateefia Misbahul Uloom",
  nameUrdu: "دارالعلوم رضويه لطيفه مصباح العلوم",
  trust: "Aalahazrat Educational and Welfare Society (Trust)",
  trustShort: "Aalahazrat Educational & Welfare Society",
  trustUrdu: "اعلیٰ حضرت ایجوکیشنل اینڈ ویلفیئر سوسائٹی",
  motto: "العلم نور",
  mottoEn: "Knowledge is Light",
  secretary: "Hafiz Rizwan",
  /** U-DISE number of the Darul Uloom (printed on the admission form header) */
  udise: "27180103303",
  directorGeneral: "Ghulam Jilani Misbahi",
  directorGeneralLine: "Director General: Ghulam Jilani Misbahi",
  address: [
    "Gut No. 196, Noori Colony,",
    "Kharpudi Road, Jalna – 431203,",
    "Maharashtra (M.H.), India",
  ],
  addressFull:
    "Gut No. 196, Noori Colony, Kharpudi Road, Jalna – 431203, Maharashtra, India",
  addressShort: "Kharpudi Road, Jalna, Maharashtra, India",
  phone: "+91-9423652786",
  email: "aalahazrattrusts@gmail.com",
  website: "aalahazrattrusts.in",
  session: "2026 – 27",
  appPrefix: "DRLM-2026-",
  /** registration numbers of the Trust */
  regNo: "Jalna/0000135/2024",
  registeredNo: "F-0013683(JLN)",
};

const px = (id: number, w = 1600) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;

export const IMG = {
  foodAid: px(6646882, 1900),
  foodAid2: px(6995221),
  volunteers: px(6646941),
  donationCentre: px(6994982, 1900),
  dropInBox: px(38429806),
  greenDome: px(11259857, 1900),
  nabawi: px(19042360, 1900),
  childQuran: px(11758987),
  jamaArches: px(20083835, 1900),
  quranOpen: px(36188877, 1900),
  quranStand: px(12932825),
  mosqueInterior: px(15129291),
  campusFront: "/images/campus-front.jpg",
  directorGeneral: "/images/director-general.jpg",
  books: "/images/islamic-books.jpg",
  jalsa: "/images/ijtema-gathering.jpg",
  masjidRender: "/images/masjid-render.jpg",
  trustEmblem: "/images/trust-emblem.jpg",
  madarsaBuilding: "/images/madarsa-building.jpg",
  jalsaDastar: "/images/jalsa-dastar-bandi.jpg",
  ursAalaHazrat: "/images/urs-aala-hazrat.jpg",
  farman: "/images/farman-mustafa.jpg",
  dargah: "/images/dargah-dome.jpg",
  flagHoisting: "/images/flag-hoisting.jpg",
  teacherStudent: "/images/teacher-student.jpg",
  studentsOutside: "/images/students-outside.jpg",
  libraryBooks: "/images/library-books.jpg",
  hifzStudents: "/images/hifz-students.jpg",
  dastarGroup: "/images/dastar-group.jpg",
  madarsaAerial: "/images/madarsa-aerial.jpg",
  hallRows: "/images/madarsa-hall-rows.jpg",
  hallBenches: "/images/madarsa-hall-benches.jpg",
};

export type Slide = {
  image: string;
  kicker: string;
  title: string;
  text: string;
  /** CSS object-position for the slide image (default centre) */
  position?: string;
  /** mirror the image so the subject sits on the right, away from the caption */
  flip?: boolean;
};

export const HERO_SLIDES: Slide[] = [
  {
    image: IMG.greenDome,
    kicker: `Session ${ORG.session} · Nazra · Hifz · Alimiyat`,
    title: "Admissions Open",
    text: "Nazra, Hifz e Quran and Alimiyat along with English, Hindi, Marathi, Maths, Science and Computer. Apply online and receive your acknowledgement slip instantly.",
  },
  {
    image: IMG.campusFront,
    kicker: "العلم نور · Knowledge is Light",
    title: "A House of Sacred Knowledge",
    text: "Darul Uloom Razvia Lateefia Misbahul Uloom — nurturing Huffaz and Ulama at Noori Colony, Kharpudi Road, Jalna.",
  },
  {
    image: IMG.quranOpen,
    kicker: "Nazra · Hifz · Alimiyat",
    title: "From Nazra to Alimiyat",
    text: "A complete path of Quranic and Islamic education — Nazra Quran, Hifz e Quran, Qirat e Quran and Alimiyat.",
  },
  {
    image: IMG.masjidRender,
    position: "center 62%",
    flip: true,
    kicker: ORG.trustShort,
    title: "Education with Welfare",
    text: "A trust serving the community of Jalna through Islamic education, tarbiyat and welfare.",
  },
];

/* ------------------------------------------------------------------ */
/*  Programmes                                                         */
/* ------------------------------------------------------------------ */
export type Programme = {
  id: string;
  title: string;
  ar: string;
  level: string;
  text: string;
  points: string[];
  image: string;
  featured?: boolean;
};

export const PROGRAMMES: Programme[] = [
  {
    id: "nazra",
    title: "Nazra Quran",
    ar: "ناظرہ قرآن",
    level: "Foundation",
    text: "Correct recitation of the Holy Quran — from Qaida to complete Nazra — with the rules of Tajweed, Makharij and daily Masnoon duas.",
    points: ["Noorani Qaida", "Makharij & Tajweed rules", "Complete Nazra", "Namaz & Masnoon duas"],
    image: IMG.childQuran,
  },
  {
    id: "hifz",
    title: "Hifz e Quran",
    ar: "حفظ القرآن",
    level: "Full-time",
    text: "Complete memorisation of the Holy Quran under experienced Huffaz, with daily Sabaq, Sabqi and Manzil revision.",
    points: ["Sabaq · Sabqi · Manzil", "Tajweed-based Hifz", "Regular assessment", "Dastar-e-Hifz"],
    image: IMG.hifzStudents,
    featured: true,
  },
  {
    id: "qirat",
    title: "Qirat e Quran",
    ar: "قراءتِ قرآن",
    level: "Specialisation",
    text: "The art of beautiful Quranic recitation — Tajweed, Makharij and the Qirat styles — under experienced Qurra, so that every letter is recited as it was revealed.",
    points: ["Tajweed & Makharij", "Lahn-e-Jali / Khafi correction", "Qirat practice & Mashq", "Recitation assessment"],
    image: IMG.teacherStudent,
  },
  {
    id: "alimiyat",
    title: "Alimiyat",
    ar: "عالمیت",
    level: "Higher Studies",
    text: "The classical course of Islamic sciences — Arabic grammar, Fiqh, Hadith, Tafsir and Aqaid — preparing students to serve as Ulama.",
    points: ["Nahw & Sarf", "Fiqh & Usool", "Hadith & Tafsir", "Aqaid-e-Ahle Sunnat"],
    image: IMG.dastarGroup,
  },
];

/* ------------------------------------------------------------------ */
/*  Admission (from the official acknowledgement slip)                 */
/* ------------------------------------------------------------------ */
export const DOCUMENTS = [
  "Student Aadhaar",
  "Father Aadhaar",
  "Mother Aadhaar",
  "Parent PAN (Father/Mother)",
  "Ration Card",
  "Electricity Bill",
  "Student Photograph",
  "Parent / Guardian Photograph",
  "Previous School TC / Marksheet",
  "Madrasa Certificates",
];

/** Display checklist: Ration Card and Electricity Bill are shown together as one "any one" item. */
/** Contact number printed on the admission form / slip only. */
export const SLIP_PHONE = "+91 9561946745";

export const ADDRESS_PROOF_LABEL = "Ration Card / Electricity Bill";
export const DOCUMENT_CHECKLIST = [
  ...DOCUMENTS.filter((d) => d !== "Ration Card" && d !== "Electricity Bill").slice(0, 4),
  ADDRESS_PROOF_LABEL,
  ...DOCUMENTS.filter((d) => d !== "Ration Card" && d !== "Electricity Bill").slice(4),
];

/** Short labels shown next to documents in checklists. */
export const DOC_TAGS: Record<string, string> = {
  [ADDRESS_PROOF_LABEL]: "Any one",
  "Ration Card": "Any one",
  "Electricity Bill": "Any one",
  "Previous School TC / Marksheet": "If school studied",
  "Madrasa Certificates": "If madrasa studied",
  "Parent / Guardian Photograph": "Father or Mother",
};

export const DOC_RULE_NOTE =
  "Upload a clear photo or PDF of every document. Ration Card or Electricity Bill — any one of the two is enough.";

export const ADMISSION_STEPS = [
  {
    title: "Fill the Online Form & Upload Documents",
    text: "Complete seven sections — student, address, parents / guardian, education, programme, documents upload and declarations.",
  },
  {
    title: "Receive Acknowledgement Slip",
    text: "Get an application number (DRLM-2026-XXXXXX) with status “Under Review”. Print it or save it as PDF.",
  },
  {
    title: "Review & Verification",
    text: "The institution reviews the application and verifies original documents at the office.",
  },
  {
    title: "Admission Confirmation",
    text: "Admission is granted only after review, verification of documents and completion of the required process.",
  },
];

export const IMPORTANT_INFO = [
  "Your application has been received and is currently under review by the institution.",
  "Submission of this form does not by itself confirm admission.",
  "Further communication, if required, will be provided by the institution.",
  "Please keep this slip safely for future reference.",
];

export const SLIP_NOTICE =
  "This slip is an acknowledgement of application submission. It is not an admission confirmation.";
export const SLIP_NOTICE_SUB =
  "Admission will be granted only after institutional review, verification of documents, and completion of the required process.";

export const TERMS_VERSION = "1.0";

export const STUDENT_TERMS = [
  "I solemnly pledge to always adhere to the Sunni Hanafi Barelvi Maslak-e-Aala Hazrat and, Insha'Allah, strictly remain a follower of this school of thought until my last breath.",
  "I will always remain clean and pure in Shariah-compliant attire, punctually offer the five daily prayers, and maintain a proper, modest personal appearance.",
  "I will not visit or wander through the city or market without sanctioned leave or prior permission, and I will regard the welfare and interests of this Darul Uloom as my own.",
  "It shall be binding upon me to show the utmost respect to all respected teachers and administrators of the Darul Uloom.",
  "I will reside in the hostel (Dar-ul-Iqamah) in mutual unity, harmony, brotherhood, and affection with fellow students, and strictly refrain from disputes and quarrels.",
  "I will strictly abstain from any form of unionism, agitation, protest, or strike against the Darul Uloom.",
  "I will attend the classroom punctually and thoroughly memorize and prepare all assigned lessons.",
  "I will consider it my duty to obey all orders and directives issued by the respected teachers and administrators of the Darul Uloom.",
  "I will not show the slightest negligence or laxity in adhering to the commandments of the noble Shariah.",
  "I will not commit any act that brings disrepute to the teachers, Principal (Mohtamim), administrators, or the Darul Uloom, or proves harmful to the institution; failing which, I shall be liable for strict disciplinary action.",
  "Interfering in any administrative affairs of this Darul Uloom is strictly prohibited, and I will completely refrain from any such interference.",
];

export const PARENT_TERMS = [
  "Guardians reacting harshly or escalating matters over every complaint of the student shall be considered fundamentally improper.",
  "If parents or guardians have any requirement or grievance, they must approach the Chief Administrator (Nazim-e-Aala) or the Headmaster (Sadr-ul-Mudarriseen) directly, rather than approaching the teachers.",
  "If leave is required under special or urgent circumstances, a formal application must be submitted to the Headmaster. Upon approval, safely escorting the student home and bringing them back to the institution shall be the guardian's responsibility.",
  "Parents or guardians are strictly prohibited from interfering in matters between teachers and students or among the students themselves. Furthermore, entering the classrooms directly during visits is strictly forbidden.",
  "Leaving for home or taking the student away without sanctioned leave will be treated as a violation, and disciplinary action will be taken.",
  "Attendance shall be mandatory whenever guardians are summoned by the Principal (Mohtamim), administration, or teachers.",
  "Guardians must visit the student periodically—once a week, fortnightly, or at least once a month.",
  "Just like the student, it shall be the religious and community duty of the guardians to regard the welfare and interests of the Madrasa as their own.",
  "If the student leaves the Darul Uloom without sanctioned leave or permission, the Madrasa shall not be held responsible.",
];

export const STUDENT_TERMS_UR = [
  "میں وعدہ کرتا ہوں ہمیشہ سنی حنفی بریلوی مسلک اعلی حضرت کا پابند رہونگا اور سختی و پابندی کے ساتھ زندگی کے اخری سانس تک انشاءاللہ العزیز اسی مسلک کا پیروکار رہونگا۔",
  "ہمیشہ لباسِ شرعی میں پاک و صاف رہ کر نمازِ پنج گانہ کا پابند رہونگا اور وضع قطع درست رکھونگا۔",
  "بلا رخصت یا اجازت بازار شہر میں نہ پھرونگا، دارالعلوم ھذا کا فائدہ و نقصان اپنا فائدہ و نقصان تصور کرونگا۔",
  "تمام اساتذہ کرام اور منتظمین دارالعلوم کا احترام کرنا مجھ پر لازم رہے گا۔",
  "دارالاقامہ میں طلباء کے ساتھ باہم اتحاد و اتفاق اور اخوت و محبت کے ساتھ رہونگا اور طلباء کے ساتھ جھگڑے وغیرہ پر سخت پرہیز کرونگا۔",
  "دارالعلوم کے خلاف کسی بھی قسم کی یونین بازی، تحریک یا ہڑتال سے لازماً بچونگا۔",
  "درسگاہ میں وقت کی پابندی کے ساتھ حاضر رہونگا دیےگئے اسباق کو یاد کرونگا۔",
  "اساتذہ کرام اور منتظمین دارالعلوم کے حکم پر عمل کرنا اپنا فریضہ سمجھونگا۔",
  "شریعتِ مطہرہ کے حکم پر عمل کرنے میں ذرا بھی سستی نہ کرونگا۔",
  "اپنی طرف سے کوئی بھی ایسا فعل و عمل سرزد نہیں ہونے دونگا جو اساتذہ، مہتمم، منتظمین و دار العلوم وغیرہ کی بدنامی کا سبب ہو یا دارالعلوم کے حق میں ضرر رساں ثابت ہو، بصورتِ دیگر سخت تادیبی کارروائی کا مستحق قرار پاؤں گا۔",
  "دارالعلوم ھذا کے کسی بھی انتظامی امور میں مداخلت کرنا سخت ممنوع ہے۔ میں ہر قسم کی دخل اندازی سے بچونگا۔",
];

export const PARENT_TERMS_UR = [
  "طالب علم کی ہر شکایت پر سرپرستوں کا شدت اختیار کرنا اصولاً غیر مناسب سمجھا جائے گا۔",
  "سرپرستوں کو اگر کوئی ضرورت یا شکایت ہو تو اساتذہ کے بجائے ڈائرکٹ ناظم اعلی یا صدر المدرسین سے ملایا جائے۔",
  "خاص ضرورت کے تحت اگر طالب علم کی رخصت طلب ہو تو صدر المدرسین کے پاس درخواست پیش کریں، بعد منظوری ساتھ لے کر جانا اور ساتھ میں لا کر چھوڑنا اپ کی ذمہ داری ہوگی۔",
  "اساتذہ اور طالب علم یا طالب علم، طالب علم کے مابین کسی بھی معاملات میں بچوں کے سرپرست کا دخل دینا یا ملنے انے کی صورت میں ڈائرکٹ اسباق روم میں چلا جانا ممنوع رہے گا۔",
  "طالب علم کا بغیر رخصت گھر جانا یا لے جانا جرم ہوگا اور اس پر تادیبی کارواہی ہوگی۔",
  "مہتمم، منتظمین یا مدرسین کبھی بھی سرپرستوں کو طلب کریں شرکت لازمی ہوگی۔",
  "سرپرستوں کا ہفتہ دو ہفتے یا مہینہ میں ایک بار ملاقات کرنا ضروری ہوگا۔",
  "طالب علم کی طرح سرپرستوں کیلئے بھی مدرسہ کا فائدہ و نقصان اپنا ذاتی فائدہ و نقصان جاننا دینی و ملی فریضہ ہوگا۔",
  "طالب علم دارالعلوم سے بغیر رخصت یا اجازت چلا جائے تو مدرسہ ذمہ دار نہیں رہے گا۔",
];

export const STUDENT_TERMS_TITLE_EN = "Admission Terms & Conditions for Students";
export const PARENT_TERMS_TITLE_EN = "Admission Terms & Conditions for Parents / Guardians";
export const STUDENT_TERMS_TITLE_UR = "شرائط داخلہ برائے طالب علم";
export const PARENT_TERMS_TITLE_UR = "شرائطِ داخلہ برائے والدین";

export const STUDENT_TERMS_HI = [
  "मैं सच्चे मन से प्रतिज्ञा करता/करती हूँ कि सदैव सुन्नी हनफ़ी बरेलवी मसलक-ए-आला हज़रत पर क़ायम रहूँगा/रहूँगी और इन्शा अल्लाह अंतिम साँस तक इसी मसलक का अनुयायी रहूँगा/रहूँगी।",
  "मैं सदैव शरई लिबास में स्वच्छ व पवित्र रहकर पाँचों वक़्त की नमाज़ की पाबंदी करूँगा/करूँगी और अपनी वेशभूषा व रहन-सहन सही रखूँगा/रखूँगी।",
  "मैं बिना छुट्टी या अनुमति के शहर या बाज़ार में नहीं घूमूँगा/घूमूँगी तथा इस दारुल उलूम के लाभ-हानि को अपना ही लाभ-हानि समझूँगा/समझूँगी।",
  "दारुल उलूम के सभी आदरणीय शिक्षकों और प्रबंधकों का सम्मान करना मुझ पर अनिवार्य रहेगा।",
  "मैं छात्रावास (दारुल इक़ामा) में साथी छात्रों के साथ आपसी एकता, भाईचारे और प्रेम से रहूँगा/रहूँगी तथा झगड़े-फ़साद से सख़्ती से बचूँगा/बचूँगी।",
  "मैं दारुल उलूम के विरुद्ध किसी भी प्रकार की यूनियनबाज़ी, आंदोलन या हड़ताल से पूरी तरह दूर रहूँगा/रहूँगी।",
  "मैं समय की पाबंदी के साथ कक्षा में उपस्थित रहूँगा/रहूँगी और दिए गए सभी पाठ अच्छी तरह याद करूँगा/करूँगी।",
  "आदरणीय शिक्षकों और प्रबंधकों के आदेशों का पालन करना अपना कर्तव्य समझूँगा/समझूँगी।",
  "शरीअत-ए-मुतहहरा के आदेशों का पालन करने में ज़रा भी सुस्ती या लापरवाही नहीं करूँगा/करूँगी।",
  "मैं ऐसा कोई कार्य नहीं करूँगा/करूँगी जिससे शिक्षकों, मोहतमिम, प्रबंधकों या दारुल उलूम की बदनामी हो या संस्था को हानि पहुँचे; ऐसा होने पर मैं कठोर अनुशासनात्मक कार्रवाई का पात्र रहूँगा/रहूँगी।",
  "इस दारुल उलूम के किसी भी प्रशासनिक मामले में हस्तक्षेप करना सख़्त मना है; मैं हर प्रकार के दख़ल से बचूँगा/बचूँगी।"
];

export const PARENT_TERMS_HI = [
  "छात्र की हर शिकायत पर अभिभावकों का उग्र रुख़ अपनाना सिद्धांततः अनुचित माना जाएगा।",
  "अभिभावकों को यदि कोई आवश्यकता या शिकायत हो तो शिक्षकों के बजाय सीधे नाज़िम-ए-आला या सद्रुल मुदर्रिसीन से मिलें।",
  "विशेष आवश्यकता में यदि छात्र की छुट्टी चाहिए तो सद्रुल मुदर्रिसीन को आवेदन दें; स्वीकृति के बाद छात्र को साथ ले जाना और वापस छोड़ना अभिभावक की ज़िम्मेदारी होगी।",
  "शिक्षक और छात्र या छात्रों के आपसी मामलों में अभिभावकों का हस्तक्षेप करना तथा मिलने आने पर सीधे कक्षा में चले जाना वर्जित रहेगा।",
  "छात्र का बिना छुट्टी घर जाना या ले जाया जाना उल्लंघन माना जाएगा और उस पर अनुशासनात्मक कार्रवाई होगी।",
  "मोहतमिम, प्रबंधकों या शिक्षकों द्वारा अभिभावकों को कभी भी बुलाए जाने पर उपस्थित होना अनिवार्य होगा।",
  "अभिभावकों को सप्ताह में एक बार, पखवाड़े में या कम से कम महीने में एक बार छात्र से मिलना आवश्यक होगा।",
  "छात्र की तरह अभिभावकों के लिए भी मदरसे के लाभ-हानि को अपना निजी लाभ-हानि समझना धार्मिक एवं सामाजिक कर्तव्य होगा।",
  "यदि छात्र दारुल उलूम से बिना छुट्टी या अनुमति के चला जाए तो मदरसा ज़िम्मेदार नहीं होगा।"
];

export const STUDENT_TERMS_TITLE_HI = "प्रवेश हेतु छात्र के नियम एवं शर्तें";
export const PARENT_TERMS_TITLE_HI = "प्रवेश हेतु अभिभावक के नियम एवं शर्तें";

export const MEDIUMS = ["Urdu", "Marathi", "English", "Hindi", "Semi-English"];
export const STANDARDS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"];

export const STATS = [
  { n: 4, suffix: "", label: "Programmes of Study", note: "Nazra to Alimiyat", plain: false },
  { n: 2, suffix: "", label: "Sanad Courses", note: "Hifz · Alimiyat", plain: false },
  { n: DOCUMENT_CHECKLIST.length, suffix: "", label: "Admission Documents", note: "One simple checklist", plain: false },
  { n: 2026, suffix: "–27", label: "Academic Session", note: "Admissions open", plain: true },
];

/* ------------------------------------------------------------------ */
/*  Home & About                                                       */
/* ------------------------------------------------------------------ */
export const LEGACY_TABS = [
  {
    id: "administration",
    label: "Administration",
    title: "Director General: Ghulam Jilani Misbahi",
    text: "The Trust and the Darul Uloom are administered under the guidance of the Director General, Ghulam Jilani Misbahi. Parents, well-wishers and scholars are welcome to visit the campus on Kharpudi Road, Jalna and join this journey of knowledge.",
    image: IMG.directorGeneral,
  },
  {
    id: "trust",
    label: "The Trust",
    title: "Aalahazrat Educational & Welfare Society",
    text: "An educational and welfare trust based at Gut No. 196, Noori Colony, Kharpudi Road, Jalna. The Society runs the Darul Uloom and serves the community through Islamic education, tarbiyat and welfare activities.",
    image: IMG.trustEmblem,
  },
  {
    id: "darul-uloom",
    label: "Darul Uloom",
    title: "Darul Uloom Razvia Lateefia Misbahul Uloom",
    text: "A seminary where children and youth learn Nazra and Hifz and progress to the higher sciences of Alimiyat — with adab, discipline and love of the Sunnah. Its emblem carries the Green Dome, a candle of guidance and the words العلم نور.",
    image: IMG.madarsaBuilding,
  },
];

export const QUOTES = [
  { ar: "العلم نور", en: "Knowledge is light.", src: "Motto of the Darul Uloom", lang: "ar" },
  {
    ar: "خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ",
    en: "The best among you are those who learn the Quran and teach it.",
    src: "Sahih al-Bukhari",
    lang: "ar",
  },
  {
    ar: "طَلَبُ الْعِلْمِ فَرِيضَةٌ عَلٰى كُلِّ مُسْلِمٍ",
    en: "Seeking knowledge is an obligation upon every Muslim.",
    src: "Sunan Ibn Majah",
    lang: "ar",
  },
  {
    ar: "مصطفٰی جانِ رحمت پہ لاکھوں سلام",
    en: "Countless salutations upon Mustafa ﷺ, the soul of mercy.",
    src: "Aala Hazrat Imam Ahmad Raza Khan",
    lang: "ur",
  },
];

export const MARQUEE = [
  { ar: "داخلے جاری ہیں", en: `Admissions open for Session ${ORG.session}`, lang: "ur" },
  ...QUOTES,
];

export const NAME_MEANINGS = [
  {
    word: "Darul Uloom",
    ar: "دارالعلوم",
    meaning: "House of Knowledge — a home where the sacred sciences are taught and lived.",
  },
  {
    word: "Razvia Lateefia",
    ar: "رضويه لطيفه",
    meaning: "Attributed to the Razvi tradition of scholarship and the divine attribute of gentle grace — embodying a character of contented faith and profound kindness.",
  },
  {
    word: "Misbahul Uloom",
    ar: "مصباح العلوم",
    meaning: "Lamp of Knowledge — the candle of guidance shown in our emblem.",
  },
];

export const EMBLEMS = [
  {
    kind: "darul" as const,
    label: "Institution",
    title: "Darul Uloom Emblem",
    points: [
      `U-DISE No: ${ORG.udise}`,
      "Provides comprehensive Islamic and traditional education.",
      "Rooted firmly in the Razvi and Barelvi tradition of Aala Hazrat.",
      "Focuses on spiritual growth, Islamic values, and moral guidance.",
    ],
  },
  {
    kind: "society" as const,
    label: "Trust",
    title: "Society Emblem",
    points: [
      "Administrative and governing body managing the institution's welfare initiatives.",
      "Trust Registration No: Jalna/0000135/2024",
      "Trust Registered No: F-0013683(JLN)",
      "Operates under the principles and tradition of Aala Hazrat.",
    ],
  },
];

export const FACTS: [string, string][] = [
  ["Institution", ORG.name],
  ["Run by", ORG.trust],
  ["Trust Registration No", ORG.regNo],
  ["Trust Registered No", ORG.registeredNo],
  ["U-DISE No", ORG.udise],
  ["Director General", ORG.directorGeneral],
  ["Address", ORG.addressFull],
  ["Academic Session", ORG.session],
  ["Email", ORG.email],
  ["Website", ORG.website],
];

export type Trustee = { name: string; role?: string; roleUr?: string };

/** Trust members, in the order of the Trust's list. */
export const TRUSTEES: Trustee[] = [
  { name: "Shafi Ahmed Manzoor Ahmed Baghban", role: "President", roleUr: "صدر" },
  { name: "Mohammad Hanif Mohammad Ibrahim Baghban", role: "Vice President", roleUr: "نائب صدر" },
  { name: "Abdul Wahab Abdul Latif Baghban", role: "Secretary", roleUr: "سیکریٹری" },
  { name: "Ghulam Jilani Abdul Hamid Ansari", role: "Joint Secretary", roleUr: "نائب سیکریٹری" },
  { name: "Faiyaz Ahmed Masood Ahmed", role: "Treasurer", roleUr: "خازن" },
  { name: "Sajid Miyan Abdul Ghafoor Baghban", role: "Member", roleUr: "ممبر" },
  { name: "Nasir Miyan Ishaq Miyan Baghban", role: "Member", roleUr: "ممبر" },
  { name: "Mohammad Gaus Mohammad Hussain Baghban", role: "Member", roleUr: "ممبر" },
  { name: "Mohammad Anees Mohammad Ibrahim Baghban", role: "Member", roleUr: "ممبر" },
];

/** Modern subjects — compulsory for every student, so they are pre-selected on the admission form. */
export const SUBJECTS = [
  { en: "English", ar: "انگریزی" },
  { en: "Hindi", ar: "ہندی" },
  { en: "Marathi", ar: "مراٹھی" },
  { en: "Maths", ar: "ریاضی" },
  { en: "Science", ar: "سائنس" },
  { en: "Computer", ar: "کمپیوٹر" },
];

/* ------------------------------------------------------------------ */
/*  Activities, gallery, FAQ                                           */
/* ------------------------------------------------------------------ */
export const ACTIVITIES = [
  {
    title: "Jalsa-e-Dastar Bandi",
    place: "Annual Convocation",
    image: IMG.jalsaDastar,
    text: "Huffaz and Ulama who complete their studies are honoured with the blessed dastar in the presence of scholars, parents and the community.",
  },
  {
    title: "Urs-e-Aala Hazrat",
    place: "25 Safar-ul-Muzaffar",
    image: IMG.ursAalaHazrat,
    text: "Remembrance of Imam Ahmad Raza Khan with Quran Khwani, Naat, Bayan, Salato Salam and Fatiha.",
  },
  {
    title: "Jashn-e-Eid Milad-un-Nabi ﷺ",
    place: "12 Rabi-ul-Awwal",
    image: IMG.greenDome,
    text: "Students present Naat, Seerah and Salam in love of the Beloved Prophet ﷺ.",
  },
  {
    title: "Gyarhvi Shareef",
    place: "Monthly · 11th",
    image: IMG.mosqueInterior,
    text: "A monthly gathering of Zikr and Fatiha in remembrance of Ghaus-e-Azam Shaykh Abdul Qadir Jilani.",
  },
  {
    title: "Bazm-e-Talaba",
    place: "Weekly Assembly",
    image: IMG.hallBenches,
    text: "Students practise Qirat, Naat and speeches — building confidence, fluency and adab.",
  },
  {
    title: "Taraweeh & Khatm-e-Quran",
    place: "Ramadan",
    image: IMG.quranStand,
    text: "Huffaz of the Darul Uloom lead Taraweeh and complete the recitation of the Holy Quran.",
  },
  {
    title: "Welfare Drives",
    place: "By the Society",
    image: IMG.farman,
    text: "Ration kits, education support and help for needy families through Aalahazrat Educational & Welfare Society.",
  },
  {
    title: "Annual Examinations",
    place: "Imtihan",
    image: IMG.books,
    text: "Written and oral examinations with results, prizes and certificates for deserving students.",
  },
];

/** Upcoming event: the first hero on the home page. It hides by itself after `endsAt`. */
export const EVENT = {
  poster: "/gallery/poster-2027.webp",
  dome: "/images/event-2027-dome.webp",
  titleUrdu: "تاجدارِ بغداد کانفرنس",
  title: "Tajdar-e-Baghdad Conference",
  subtitle: "Jashn-e-Dastar-e-Hifz",
  date: "Sunday, 10 January 2027, 1 Sha’ban 1448",
  place: "After Maghrib until 11 PM at Darul Uloom, Kharpudi Road, Jalna",
  startsAt: "2027-01-10T18:00:00+05:30",
  endsAt: "2027-01-11T00:00:00+05:30",
  guest: "Allama Syed Muhammad Mahmood Ashraf Ashrafi Jilani",
  guestTitle: "Sajjada Nasheen, Kichhauchha Sharif",
  graduates: [
    ["Kishanganj", "Hafiz Muhammad Tahseen Qadri"],
    ["Purnia", "Hafiz Muhammad Kashif"],
    ["Purnia", "Hafiz Muhammad Arbaz"],
    ["Purnia", "Hafiz Muhammad Hasan Raza"],
  ],
  people: [
    ["Special address", "Mufti Arif Hussain Ashrafi Jami"],
    ["Conducting the gathering", "Peer Nawaz Ashrafi"],
    ["Naat", "Suhail Raza, Balrampur"],
    ["Naat", "Abdul Rasheed, Nanded"],
    ["Organised under", "Ghulam Jilani Qadri Misbahi"],
  ],
  /** [when, what, note] */
  schedule: [
    ["After Maghrib", "Langar-e-Ghaus-e-Azam", "Langar is arranged for guests after Maghrib namaz."],
    ["Maghrib to Isha", "Students’ educational presentation", "By the children of the Darul Uloom."],
    ["The jalsa", "Naat, bayan and address", "With the chief guest and visiting ulama."],
    ["Dastar bandi", "Honouring the Huffaz", "Four students receive the dastar of Hifz."],
    ["Closing, by 11 PM", "Dua", "Led by the chief guest, Syed Muhammad Mahmood Ashraf."],
  ],
  spiritual: [
    "Allama Abdul Hameed Noori (alaihir rahmah), Sitamarhi, Bihar",
    "Syed Ahmad Sher Sawar Hasan Hussaini",
    "Hazrat Jaan Muhammad Shah",
    "Hazrat Babullah Shah",
  ],
  stage: [
    "Mufti Ghulam Nabi Amjadi",
    "Hafiz Rizwan al-Qadri",
    "Hafiz Tasawwur Raza",
    "Maulana Ziaur Rahman",
    "Hafiz Mubarak Husain",
    "Hafiz Fayyaz Alam",
    "Master Muhammad Sameer Ahmad",
  ],
};

export const GALLERY = [
  { src: "/gallery/campus-front-view.webp", title: "Madarsa Front View", cat: "Campus" },
  { src: "/gallery/arched-verandah.webp", title: "Arched Verandah", cat: "Campus" },
  { src: "/gallery/courtyard-flagpole.webp", title: "Courtyard & Flagpole", cat: "Campus" },
  { src: "/gallery/madarsa-building-flags.webp", title: "Madarsa Building", cat: "Campus" },
  { src: "/gallery/rooftop-sunset.webp", title: "Sunset from the Rooftop", cat: "Campus" },
  { src: "/gallery/rooftop-evening.webp", title: "Rooftop at Dusk", cat: "Campus" },
  { src: "/gallery/corridor-staircase.webp", title: "Corridor & Staircase", cat: "Campus" },
  { src: "/gallery/playground.webp", title: "Playground", cat: "Campus" },
  { src: "/gallery/prayer-study-hall.webp", title: "Prayer & Study Hall", cat: "Facilities" },
  { src: "/gallery/office.webp", title: "Office", cat: "Facilities" },
  { src: "/gallery/ro-water-plant.webp", title: "Drinking Water (RO) Plant", cat: "Facilities" },
  { src: "/gallery/new-building-construction.webp", title: "New Building Under Construction", cat: "Construction" },
  { src: "/gallery/new-building-upper-floor.webp", title: "New Building, Upper Floor", cat: "Construction" },
  { src: "/gallery/new-building-hall.webp", title: "New Building, Hall", cat: "Construction" },
  { src: "/gallery/courtyard-paver-view.webp", title: "Courtyard & New Building View", cat: "Campus" },
  { src: "/gallery/courtyard-steps-water-tank.webp", title: "Courtyard, Steps & Water Tank", cat: "Campus" },
  { src: "/gallery/rooftop-flag-sunset.webp", title: "Flag on the Rooftop at Sunset", cat: "Campus" },
  { src: "/gallery/computer-lab.webp", title: "Computer Lab", cat: "Facilities" },
  { src: "/gallery/students-teacher-courtyard.webp", title: "Students & Teacher in the Courtyard", cat: "Campus" },
  { src: "/gallery/campus-aerial-sunset.webp", title: "Madarsa Campus, Aerial View", cat: "Campus" },
  { src: "/gallery/washroom-block.webp", title: "Washroom Block", cat: "Facilities" },
  { src: "/gallery/arch-view-courtyard.webp", title: "Courtyard Through the Arch", cat: "Campus" },
  { src: "/gallery/new-building-exterior.webp", title: "New Building, Exterior", cat: "Construction" },
  { src: "/gallery/new-building-interior.webp", title: "New Building, Interior", cat: "Construction" },
  { src: "/gallery/washroom-interior.webp", title: "Washroom Interior", cat: "Facilities" },
  { src: "/gallery/poster-2027.webp", title: "Jashn-e-Dastar-e-Hifz 2027", cat: "Events" },
  { src: "/gallery/poster-2026.webp", title: "Jashn-e-Dastar-e-Hifz 2026", cat: "Events" },
  { src: "/gallery/poster-2025.webp", title: "Jalsa Dastar-e-Hifz 2025", cat: "Events" },
  { src: "/gallery/poster-2024.webp", title: "Jalsa Dastar-e-Hifz 2024", cat: "Events" },
];

export const FAQS = [
  {
    q: `How do I apply for admission for Session ${ORG.session}?`,
    a: "Open the Admission page and fill the online form — student, address, parents / guardian, education, programme, documents and declarations. On submission you receive an acknowledgement slip with an application number such as DRLM-2026-000123.",
  },
  {
    q: "Does the acknowledgement slip confirm admission?",
    a: "No. The slip is an acknowledgement of application submission, not an admission confirmation. Admission is granted only after institutional review, verification of documents and completion of the required process.",
  },
  {
    q: "Which documents are required?",
    a: "You upload every document in the form (photo or PDF): Student Aadhaar, Father Aadhaar, Mother Aadhaar, Parent PAN (at least one of Father or Mother), Student Photograph, Parent / Guardian Photograph (Father or Mother), Previous School TC / Marksheet and Madrasa Certificates. For address proof, Ration Card or Electricity Bill — any one of the two is enough.",
  },
  {
    q: "Is the student's school education considered?",
    a: "Yes. The form records modern education details — school name, medium, standard / class and TC or marksheet — so the student's schooling is kept in view along with madrasa education.",
  },
  {
    q: "How can I check my application status?",
    a: "Please keep your acknowledgement slip safe and contact the office with your application number. Further communication, if required, will be provided by the institution.",
  },
  {
    q: "Where is the Darul Uloom located?",
    a: ORG.addressFull,
  },
];

/* ------------------------------------------------------------------ */
/*  Donate                                                             */
/* ------------------------------------------------------------------ */
export const DONATE_PURPOSES = [
  {
    id: "zakat",
    title: "Zakat",
    ur: "زکوٰۃ",
    text: "Fulfil your annual obligation. Please mention Zakat so the office records it separately.",
    image: IMG.donationCentre,
  },
  {
    id: "sadqa",
    title: "Sadqa",
    ur: "صدقہ",
    text: "Voluntary charity that protects from hardship and brings barakah to wealth.",
    image: IMG.dropInBox,
  },
  {
    id: "lillah",
    title: "Lillah — General",
    ur: "للہ",
    text: "Give for the general needs of the Darul Uloom and the Society — wherever it is needed most.",
    image: IMG.hallRows,
  },
  {
    id: "student",
    title: "Sponsor a Student",
    ur: "طالبِ علم کی کفالت",
    text: "Support the food, stay and studies of a student of Hifz or Alimiyat.",
    image: IMG.hallBenches,
  },
  {
    id: "books",
    title: "Books & Learning",
    ur: "کتب و تعلیمی سامان",
    text: "Quran copies, kitabs, stationery and classroom materials for students.",
    image: IMG.books,
  },
  {
    id: "welfare",
    title: "Welfare & Ration Kits",
    ur: "فلاحی خدمات",
    text: "Help needy families of the community through the Society's welfare work.",
    image: IMG.foodAid,
  },
];

export const DONATE_AMOUNTS = [500, 1000, 2500, 5000, 10000, 25000];

export const PAY_MODES = ["UPI", "Bank Transfer", "Cash at Office", "Cheque / DD"];

/**
 * Direct payment details (bank + UPI QR) — shown on the Donate page and on the pledge slip.
 * Temporary: remove these once the Cashfree online payment is live.
 */
export const PAYMENT = {
  accountName: "Aalahazrat Educational and Welfare Society",
  bank: "AU Small Finance Bank Pvt. Ltd.",
  accountNo: "2602236012869935",
  ifsc: "AUBL0002360",
  upi: "aalahazrateducationalandwelfar3122@aubank",
  qr: "/images/trust-qr.png",
  donatePrefix: "DON-2026-",
};

export const DONATE_STEPS = [
  {
    title: "Choose & Pledge",
    text: "Select the purpose and amount, add your details and submit your pledge.",
  },
  {
    title: "Get Your Reference",
    text: "You receive a pledge slip with a reference number (DON-2026-000001). Print or save it.",
  },
  {
    title: "Send the Amount",
    text: "Pay by UPI, bank transfer, cheque / DD or in person at the office. Quote your reference number.",
  },
  {
    title: "Office Confirmation",
    text: "The office confirms once the amount is received and verified, and issues the payment receipt.",
  },
];

export const DONATE_NOTICE = "This slip is a donation pledge acknowledgement. It is not a payment receipt.";
export const DONATE_NOTICE_SUB =
  "A payment receipt is issued by the office only after the amount is received and verified. Please quote your reference number while paying.";

export const DONATE_FAQS = [
  {
    q: "Is this an online payment?",
    a: "No. This page records your pledge and gives you a reference number. The amount itself is sent through UPI, bank transfer, cheque / DD, or cash at the office, and the office confirms it once received.",
  },
  {
    q: "How do I donate my Zakat?",
    a: "Choose “Zakat” as the purpose and mention it while paying. The office records Zakat under its own head. If you are unsure whether someone is eligible, please consult your trusted scholar.",
  },
  {
    q: "What is Esaal-e-Sawab?",
    a: "You may add the name of a deceased relative or loved one in the optional field. The office will mention it in its duas and Fatiha.",
  },
  {
    q: "Can I give anonymously?",
    a: "Yes. Tick “Keep my name private” and your name will not be displayed anywhere publicly. The office still keeps it for its own records and for your receipt.",
  },
  {
    q: "Who should I contact if I face a problem?",
    a: `Write to ${ORG.email} with your reference number, or use the Contact page.`,
  },
];

/* ------------------------------------------------------------------ */
/*  Sadqa Box                                                          */
/* ------------------------------------------------------------------ */
export const SADQA_STEPS = [
  {
    title: "Send Your Request",
    text: "Fill the short form with your name, contact number and the address where the box will be kept.",
  },
  {
    title: "Get a Request Number",
    text: "You receive a request slip (SBX-2026-000001) with status “Request Received”.",
  },
  {
    title: "Office Verification",
    text: "A representative of the office calls you, confirms the place and approves the request. You get a WhatsApp message when it is approved.",
  },
  {
    title: "Box Delivered, Placed & Collected",
    text: "The box is delivered and placed with a serial number (status “Delivered”). It is collected on the agreed schedule with a written entry.",
  },
];

export const SADQA_TIPS = [
  "Keep the box in a clean, safe and respectful place — at home, shop, office or masjid.",
  "Drop a small amount daily — consistency matters more than size.",
  "Do not open the box yourself. It is opened only at the time of collection, by the office team.",
  "Every collection is written against the box serial number.",
  "Make intention (niyyat) and dua with every drop, and include your family.",
  "Inform the office if the box is lost, damaged or you are shifting.",
];

export const SADQA_LOCATIONS = ["Home", "Shop / Business", "Masjid", "Office", "Other"];

export const SADQA_FREQUENCIES = ["Every month", "Every 2 months", "Every 3 months", "When the box is full"];

export const SADQA_TIMES = ["Morning", "Afternoon", "Evening", "Any time"];

export const SADQA_NOTICE = "This slip acknowledges your request. It is not a confirmation of box allotment.";
export const SADQA_NOTICE_SUB =
  "The Trust decides on allotment after verification. A representative will contact you on the number provided.";

export const SADQA_FAQS = [
  {
    q: "What is a Sadqa Box?",
    a: "A small collection box kept at your home, shop or masjid. Family members drop small amounts of sadqa daily. The office collects the box on a schedule and uses the amount for education and welfare.",
  },
  {
    q: "Does a request guarantee a box?",
    a: "No. The request is reviewed and the office decides on allotment after verification and availability. You will be informed on the mobile number you provide.",
  },
  {
    q: "Is there any charge for the box?",
    a: "The form does not ask for any payment. If the office has any requirement, it will tell you directly when it calls.",
  },
  {
    q: "Can I request more than one box?",
    a: "Yes — for example one for home and one for a shop. Mention the number of boxes in the form, and use a separate request for a different address.",
  },
  {
    q: "How do I check my request?",
    a: "Please keep your slip safe and contact the office with your request number.",
  },
];

export const SADQA_HADITH = {
  ar: "مَا نَقَصَتْ صَدَقَةٌ مِنْ مَالٍ",
  en: "Charity never decreases wealth.",
  src: "Sahih Muslim",
};
