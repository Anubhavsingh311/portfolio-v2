// Single source of truth for every word and number on the site.
export const PERSON = {
  name: 'Anubhav Singh',
  email: 'anubhav.singh.chaudary311@gmail.com',
  github: 'https://github.com/Anubhavsingh311',
  linkedin: 'https://www.linkedin.com/in/anubhav-singh3116/',
  leetcode: 'https://leetcode.com/u/AnubhavSingh311/',
};
const gh = (r) => `${PERSON.github}/${r}`;
const live = (r) => `https://anubhavsingh311.github.io/${r}/`;

export const STATIONS = [
  { id: 'release', title: PERSON.name },
  {
    id: 'aml',
    title: 'AML Transaction Scorer',
    bars: [
      ['Two-stage XGBoost', 0.717],
      ['GraphSAGE', 0.644],
      ['GCN', 0.643],
      ['Single XGBoost', 0.331],
    ],
    live: live('anti-money-laundering-scorer'),
    code: gh('anti-money-laundering-scorer'),
  },
  {
    id: 'fraud',
    title: 'Fraud Detection Pipeline',
    code: gh('Fraud-Detection-Pipeline'),
  },
  {
    id: 'delivery',
    title: 'Food Delivery Time Prediction',
    bars: [
      ['LightGBM', 3.05],
      ['Linear regression', 4.78],
    ],
    live: live('Food_Delivery_time_prediction'),
    code: gh('Food_Delivery_time_prediction'),
  },
  {
    id: 'gate',
    title: 'Diabetes Risk Model',
    live: live('Diabetes_prediction'),
    code: gh('Diabetes_prediction'),
  },
  {
    id: 'orrery',
    title: '3D Web Design Skill',
    demos: ['https://v8-turbo-lab.vercel.app', 'https://helios-v8-atlas.vercel.app'],
    code: gh('3D-web-design-skill'),
  },
  {
    id: 'press',
    title: 'Resume-to-Portfolio Generator',
    live: live('resume-to-portfolio'),
    code: gh('resume-to-portfolio'),
  },
  { id: 'basin', title: 'Let’s build the next one.' },
];

export const ALSO_BUILT = [
  {
    title: 'Graduate Placement Prediction',
    note: '87.21% cross-validation accuracy, 0.933 AUC (logistic regression).',
    code: gh('graduate_student_placability_prediction'),
  },
  {
    title: 'CivicPulse AI',
    note: 'Prototype. The front end is not yet connected to its back end.',
    code: gh('CivicPulse-AI'),
  },
  { title: 'LeetCode in Java', note: '120+ solutions.', code: gh('leetcode_daily') },
];
export const CERTIFICATIONS = [
  'Microsoft Certified: Azure Fundamentals',
  'Introduction to Generative AI Learning Path (Google)',
  'Claude 101 (Anthropic)',
  'RAG with MongoDB',
];

// Gradient Boosting, validation set: [threshold, precision, recall]
export const GATE = [
  [0.1, 0.513, 0.909],
  [0.15, 0.611, 0.856],
  [0.2, 0.702, 0.807],
  [0.25, 0.778, 0.775],
  [0.3, 0.859, 0.75],
  [0.35, 0.907, 0.725],
  [0.4, 0.937, 0.71],
  [0.45, 0.958, 0.697],
  [0.5, 0.978, 0.685],
  [0.55, 0.99, 0.679],
  [0.6, 0.995, 0.674],
  [0.65, 0.997, 0.673],
  [0.7, 1.0, 0.669],
];
export const FRAUD = { caught: 83, falseAlarms: 20, missed: 15, whiteSample: 220 };
