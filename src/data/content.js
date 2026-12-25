// All site copy lives here so it can later be served by a Python API without touching components.

export const nav = [
  { id: 'news', label: 'News' },
  { id: 'identity', label: 'About' },
  { id: 'ryz27', label: "RYZ'27" },
  { id: 'vision', label: 'Vision' },
  { id: 'faq', label: 'FAQ' },
];

export const hero = {
  eyebrow: 'Bahawalpur · Youth-led',
  title: 'RYZ',
  subtitle: 'Royalty Meets Rhythm',
  lead: 'A youth-led initiative dedicated to promoting entertainment, creativity and event culture in Bahawalpur.',
};

export const marquee = ['Royalty', 'Rhythm', 'Creativity', 'Collaboration', 'Community', 'Bahawalpur'];

export const identity = {
  eyebrow: 'Who We Are',
  title: 'Organisational Identity',
  paragraphs: [
    'RYZ is a youth-led initiative dedicated to promoting entertainment, creativity and event culture in Bahawalpur.',
    'We aim to bring people together through thoughtfully organised events, meaningful collaborations and engaging experiences, while creating new opportunities for youth, talent and the local community.',
  ],
  statement:
    'Our vision is to put Bahawalpur on the map as a growing hub for youth-driven entertainment and events.',
};

export const pillars = {
  eyebrow: 'What We Stand For',
  title: 'Rooted in Heritage, Built for Youth',
  items: [
    {
      numeral: 'I',
      title: 'Creativity',
      text: 'Original ideas and fresh formats that give young talent a stage of its own.',
    },
    {
      numeral: 'II',
      title: 'Collaboration',
      text: 'Meaningful partnerships that turn individual talent into shared experiences.',
    },
    {
      numeral: 'III',
      title: 'Community',
      text: 'Events built for Bahawalpur, inspired by the city’s royal heritage and its people.',
    },
  ],
};

export const ryz27 = {
  title: 'RYZ’27',
  heading: 'Be a Part of Something Bigger',
  text: 'Every great legacy starts somewhere. From small gatherings to grand celebrations, every event is another step towards something extraordinary. We’re just getting started, and there’s a place for you in this journey.',
  signoff: 'Be a part of RYZ’27.',
};

export const vision = {
  eyebrow: 'The Flagship',
  title: 'The Vision of RYZ’27',
  paragraphs: [
    'To redefine Bahawalpur’s event culture by creating a year-round platform for creativity, collaboration, and extraordinary experiences. Rooted in the city’s royal heritage and cultural identity, RYZ aims to bring people together, nurture young talent, and transform small beginnings into remarkable milestones.',
    'With every event, we aspire to build something greater than a gathering. A legacy that grows, inspires, and sets new standards for the city’s entertainment and event landscape.',
  ],
  signature: 'RYZ | Where Royalty Meets Rhythm.',
};

export const news = {
  eyebrow: 'Latest from RYZ',
  title: 'News & Announcements',
  bannerLabel: 'Latest',
};

export const join = {
  heading: 'Register for RYZ’27',
  text: 'Every great legacy starts somewhere. We’re just getting started, and there’s a place for you in this journey.',
  signoff: 'Be a part of RYZ’27.',
};

// Mirrors the backend list (GET /api/roles); used until that request returns.
export const roles = ['Attendee', 'Volunteer', 'Performer / Talent', 'Sponsor / Partner'];

export const roleDetails = {
  Attendee: 'Be in the crowd and experience RYZ’27 first-hand.',
  Volunteer: 'Help organise and run the events behind the scenes.',
  'Performer / Talent': 'Bring your talent to the RYZ stage.',
  'Sponsor / Partner': 'Collaborate with RYZ and back the city’s youth.',
};

export const eventDetails = [
  { label: 'When', value: 'To be announced', note: 'Dates will be posted in the News banner at the top of this page.' },
  { label: 'Where', value: 'Bahawalpur', note: 'Venue details will follow with the official announcement.' },
  { label: 'Who', value: 'Youth, talent & the community', note: 'Attendees, volunteers, performers and partners.' },
];

export const faq = {
  eyebrow: 'Questions',
  title: 'Frequently Asked',
  items: [
    {
      q: 'What is RYZ?',
      a: 'RYZ is a youth-led initiative dedicated to promoting entertainment, creativity and event culture in Bahawalpur.',
    },
    {
      q: 'What is RYZ’27?',
      a: 'RYZ’27 is our flagship: a platform for creativity, collaboration and extraordinary experiences, rooted in Bahawalpur’s royal heritage and built to nurture young talent.',
    },
    {
      q: 'When and where will it take place?',
      a: 'RYZ’27 takes place in Bahawalpur. Dates and venue will be announced in the News banner at the top of this site.',
    },
    {
      q: 'Who can register?',
      a: 'Anyone who wants to be part of it: attendees, volunteers, performers and talent, and sponsors or partners. Pick the option that fits you in the registration form.',
    },
    {
      q: 'How will I hear about updates?',
      a: 'Every announcement is posted in the News section at the top of this page, and the RYZ team will contact registered people with updates.',
    },
    {
      q: 'Can my organisation partner with RYZ?',
      a: 'Yes. Register as “Sponsor / Partner” and tell us about your organisation in the message field, or email ryzofficial@gmail.com, and the team will reach out.',
    },
  ],
};

export const contact = {
  email: 'ryzofficial@gmail.com',
  whatsapp: { display: '+92 328 7618114', number: '923287618114' },
};

export const footer = {
  blurb:
    'A youth-led initiative promoting entertainment, creativity and event culture in Bahawalpur.',
  motto: 'Where Royalty Meets Rhythm',
  place: 'Bahawalpur, Pakistan',
  credit: { name: 'Kashan Abid', phone: '+923149610174' },
};
