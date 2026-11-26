const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const dialogManager = require('./dialog_manager');

const PORT = process.env.PORT || 3000;
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_FILE = path.join(ROOT_DIR, '.env');
const PUBLIC_DIR = path.join(__dirname, 'public');
const RECORDINGS_DIR = path.join(__dirname, 'recordings');
const MAX_JSON_BYTES = 1024 * 1024;

const LANG_NAMES = {
  'en-IN': 'English',
  'kn-IN': 'Kannada',
  'hi-IN': 'Hindi',
  'te-IN': 'Telugu',
  'ta-IN': 'Tamil'
};

if (!fs.existsSync(RECORDINGS_DIR)) {
  fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req, maxBytes = MAX_JSON_BYTES) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        req.destroy();
        reject(new Error('Request payload too large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function getSarvamKey() {
  const envVal = (process.env.SARVAM_API_KEY || '').trim();
  if (envVal && !envVal.includes('your_sarvam_api_key')) {
    return envVal;
  }
  for (const file of [ENV_FILE, path.join(ROOT_DIR, '.env.local')]) {
    if (!fs.existsSync(file)) continue;
    const match = fs.readFileSync(file, 'utf8').match(/SARVAM_API_KEY\s*=\s*(["']?)(.*?)\1(\r?\n|$)/);
    if (match && match[2]) {
      const val = match[2].trim();
      if (val && !val.includes('your_sarvam_api_key')) return val;
    }
  }
  return '';
}

// Helper to save Sarvam key to .env
function saveSarvamKey(key) {
  const cleanKey = (key || '').trim();
  let content = '';
  if (fs.existsSync(ENV_FILE)) {
    content = fs.readFileSync(ENV_FILE, 'utf8');
    if (content.includes('SARVAM_API_KEY=')) {
      content = content.replace(/SARVAM_API_KEY\s*=.*/g, `SARVAM_API_KEY=${cleanKey}`);
    } else {
      content += `\nSARVAM_API_KEY=${cleanKey}\n`;
    }
  } else {
    content = `SARVAM_API_KEY=${cleanKey}\n`;
  }
  fs.writeFileSync(ENV_FILE, content, 'utf8');
  process.env.SARVAM_API_KEY = cleanKey;
  return cleanKey;
}

// High-Definition Sales & Conversational V4 Speakers
const V4_FLASH_SPEAKERS = [
  'simran_en_sales', 'simran_en_conversation', 'deven_en_conversation', 'amelia_en_conversational', 'sophia_en_conversational',
  'chaitra_kn_conversation', 'chetan_kn_conversation',
  'simran_hi_sales', 'aditya_hi_sales', 'simran_hi_conversation', 'shreya_hi_conversational',
  'kavitha_te_conversation', 'pooja_te_conversation',
  'gokul_ta_narration', 'vijay_ta_narration', 'aravind_ta_ads'
];

function getDefaultSpeakerForLang(lang) {
  if (lang === 'kn-IN') return 'chaitra_kn_conversation';
  if (lang === 'hi-IN') return 'simran_hi_sales';
  if (lang === 'te-IN') return 'kavitha_te_conversation';
  if (lang === 'ta-IN') return 'gokul_ta_narration';
  return 'simran_en_sales';
}

// Sarvam TTS Helper (Optimized for High-Fidelity 24kHz Human Voice)
function callSarvamTTS(apiKey, { text, language_code, speaker, pace, pitch }) {
  return new Promise((resolve, reject) => {
    const lang = language_code || 'en-IN';
    const chosenSpeaker = speaker || getDefaultSpeakerForLang(lang);
    const useV4 = V4_FLASH_SPEAKERS.includes(chosenSpeaker);

    const postData = JSON.stringify({
      inputs: [text],
      target_language_code: lang,
      speaker: chosenSpeaker,
      pitch: pitch !== undefined ? Number(pitch) : 0,
      pace: pace !== undefined ? Number(pace) : 1.0,
      loudness: 1.5,
      speech_sample_rate: 24000,
      enable_preprocessing: true,
      model: useV4 ? 'bulbul:v4-flash' : 'bulbul:v3'
    });

    const options = {
      hostname: 'api.sarvam.ai',
      port: 443,
      path: '/text-to-speech',
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(parsed);
          } else {
            reject(new Error(parsed.message || parsed.error || `Sarvam TTS Error: ${res.statusCode} ${body}`));
          }
        } catch (e) {
          reject(new Error(`Failed to parse Sarvam response: ${body}`));
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.write(postData);
    req.end();
  });
}

// Sarvam 105B Conversational Brain Helper
function callSarvamLLM(apiKey, { messages }) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      model: 'sarvam-105b-conversations',
      messages: messages,
      temperature: 0.6,
      max_tokens: 140
    });

    const options = {
      hostname: 'api.sarvam.ai',
      port: 443,
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          if (res.statusCode >= 200 && res.statusCode < 300 && parsed.choices && parsed.choices[0]) {
            resolve(parsed.choices[0].message.content.trim());
          } else {
            reject(new Error(parsed.message || (parsed.error && parsed.error.message) || `Sarvam LLM Error: ${res.statusCode}`));
          }
        } catch (e) {
          reject(new Error(`Failed to parse Sarvam LLM response: ${body}`));
        }
      });
    });

    req.on('error', e => reject(e));
    req.write(postData);
    req.end();
  });
}

// Sarvam STT Helper
function callSarvamSTT(apiKey, { audioBuffer, filename, language_code }) {
  return new Promise((resolve, reject) => {
    const boundary = '----SarvamFormBoundary' + Math.random().toString(36).substring(2);
    const crlf = '\r\n';

    let headerPart = `--${boundary}${crlf}`;
    headerPart += `Content-Disposition: form-data; name="model"${crlf}${crlf}`;
    headerPart += `saaras:v2${crlf}`;

    headerPart += `--${boundary}${crlf}`;
    headerPart += `Content-Disposition: form-data; name="language_code"${crlf}${crlf}`;
    headerPart += `${language_code || 'unknown'}${crlf}`;

    headerPart += `--${boundary}${crlf}`;
    headerPart += `Content-Disposition: form-data; name="file"; filename="${filename || 'recording.wav'}"${crlf}`;
    headerPart += `Content-Type: audio/wav${crlf}${crlf}`;

    const footerPart = `${crlf}--${boundary}--${crlf}`;

    const postData = Buffer.concat([
      Buffer.from(headerPart, 'utf8'),
      audioBuffer,
      Buffer.from(footerPart, 'utf8')
    ]);

    const options = {
      hostname: 'api.sarvam.ai',
      port: 443,
      path: '/speech-to-text',
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': postData.length
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(parsed);
          } else {
            reject(new Error(parsed.message || parsed.error || `Sarvam STT Error: ${res.statusCode} ${body}`));
          }
        } catch (e) {
          reject(new Error(`Failed to parse Sarvam STT response: ${body}`));
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.write(postData);
    req.end();
  });
}

// Sarvam 105B Conversational Brain Helper
function callSarvamLLM(apiKey, { messages }) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      model: 'sarvam-105b-conversations',
      messages: messages,
      temperature: 0.6,
      max_tokens: 140
    });

    const options = {
      hostname: 'api.sarvam.ai',
      port: 443,
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'api-subscription-key': apiKey,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          if (res.statusCode >= 200 && res.statusCode < 300 && parsed.choices && parsed.choices[0]) {
            resolve(parsed.choices[0].message.content.trim());
          } else {
            reject(new Error(parsed.message || (parsed.error && parsed.error.message) || `Sarvam LLM Error: ${res.statusCode}`));
          }
        } catch (e) {
          reject(new Error(`Failed to parse Sarvam LLM response: ${body}`));
        }
      });
    });

    req.on('error', e => reject(e));
    req.write(postData);
    req.end();
  });
}

// Qualification Flow Scenarios across 5 languages
const SCRIPTS = {
  'en-IN': {
    name: 'English',
    turns: [
      {
        step: 1,
        agentText: "Hello! Namaste, I am calling from Vayu Infra regarding your inquiry for our Aerotropolis luxury villa plots near Bangalore International Airport. Are you looking for investment or self-use?",
        expectedLead: "I am looking for an investment.",
        phoneticLead: "I am looking for an investment or villa plot."
      },
      {
        step: 2,
        agentText: "Great choice! Our gated community plots start around 50 to 60 Lakhs with 40 plus luxury amenities and clear BIAAPA approvals. Does this budget range align with what you have in mind?",
        expectedLead: "Yes, 50 to 60 Lakhs fits my budget.",
        phoneticLead: "Yes, 50 to 60 Lakhs fits my budget perfectly."
      },
      {
        step: 3,
        agentText: "Wonderful! How soon are you planning to finalize your property purchase?",
        expectedLead: "Within the next 1 to 2 months.",
        phoneticLead: "Within the next 1 or 2 months."
      },
      {
        step: 4,
        agentText: "Understood. The best way to experience our Aerotropolis project is to see it in person. Would you be interested in visiting the project site this Sunday around 11:00 AM?",
        expectedLead: "Yes, Sunday 11 AM works for me.",
        phoneticLead: "Yes, Sunday 11 AM works for me and my family."
      },
      {
        step: 5,
        agentText: "Excellent! I have confirmed your site visit for Sunday at 11:00 AM. Our relationship manager will connect with you and share the location pin and master plan on WhatsApp shortly. Thank you for choosing Vayu Infra!",
        expectedLead: "Thank you, see you Sunday.",
        phoneticLead: "Thank you very much."
      }
    ]
  },
  'kn-IN': {
    name: 'Kannada (ಕನ್ನಡ)',
    turns: [
      {
        step: 1,
        agentText: "ನಮಸ್ಕಾರ! ನಾನು ವಾಯು ಇನ್‌ಫ್ರಾ ಕಡೆಯಿಂದ ಕರೆ ಮಾಡುತ್ತಿದ್ದೇನೆ. ಬೆಂಗಳೂರು ಅಂತರರಾಷ್ಟ್ರೀಯ ವಿಮಾನ ನಿಲ್ದಾಣದ ಸಮೀಪವಿರುವ ನಮ್ಮ ಏರೋಟ್ರೋಪೊಲಿಸ್ ವಿಲ್ಲಾ ಪ್ಲಾಟ್‌ಗಳ ಬಗ್ಗೆ ನೀವು ವಿಚಾರಿಸಿದ್ದೀರಿ. ನೀವು ಹೂಡಿಕೆಗಾಗಿ ಅಥವಾ ಸ್ವಂತ ಮನೆ ನಿರ್ಮಾಣಕ್ಕಾಗಿ ಹುಡುಕುತ್ತಿದ್ದೀರಾ?",
        expectedLead: "ನಾನು ಹೂಡಿಕೆಗಾಗಿ ನೋಡ್ತಿದ್ದೀನಿ.",
        phoneticLead: "Naanu hoodikegaagi nodtiddini (I am looking for investment)."
      },
      {
        step: 2,
        agentText: "ತುಂಬಾ ಸಂತೋಷ! ನಮ್ಮ ಗೇಟೆಡ್ ಕಮ್ಯುನಿಟಿ ಪ್ಲಾಟ್‌ಗಳು 50 ರಿಂದ 60 ಲಕ್ಷದ ಬಜೆಟ್‌ನಲ್ಲಿ ಲಭ್ಯವಿವೆ, ಜೊತೆಗೆ 40ಕ್ಕೂ ಹೆಚ್ಚು ಸೌಲಭ್ಯಗಳಿವೆ. ಈ ಬಜೆಟ್ ನಿಮಗೆ ಸರಿಹೊಂದುತ್ತದೆಯೇ?",
        expectedLead: "ಹೌದು, 50 ರಿಂದ 60 ಲಕ್ಷದ ಬಜೆಟ್ ಸರಿಹೊಂದುತ್ತದೆ.",
        phoneticLead: "Haudu, 50 rinda 60 lakshada budget sarihonduttade (Yes, 50-60L fits)."
      },
      {
        step: 3,
        agentText: "ಉತ್ತಮ. ನೀವು ಯಾವಾಗ ಖರೀದಿಸಲು ಯೋಜಿಸುತ್ತಿದ್ದೀರಿ?",
        expectedLead: "ಮುಂದಿನ 1 ರಿಂದ 2 ತಿಂಗಳಲ್ಲಿ.",
        phoneticLead: "Mundina 1 rinda 2 tingalalli (In next 1 to 2 months)."
      },
      {
        step: 4,
        agentText: "ಖಂಡಿತ. ನಮ್ಮ ಏರೋಟ್ರೋಪೊಲಿಸ್ ಯೋಜನೆಯನ್ನು ನೇರವಾಗಿ ನೋಡಲು, ಈ ಭಾನುವಾರ ಬೆಳಗ್ಗೆ 11 ಗಂಟೆಗೆ ಸೈಟ್ ಭೇಟಿಗೆ ಬರಲು ನಿಮಗೆ ಸಾಧ್ಯವೇ?",
        expectedLead: "ಹೌದು, ಭಾನುವಾರ ಬೆಳಗ್ಗೆ 11 ಗಂಟೆ ಸರಿ.",
        phoneticLead: "Haudu, bhaanuvāra belagge 11 gante sari (Yes, Sunday 11 AM works)."
      },
      {
        step: 5,
        agentText: "ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ಸೈಟ್ ವಿಸಿಟ್ ಭಾನುವಾರ ಬೆಳಗ್ಗೆ 11 ಗಂಟೆಗೆ ನಿಗದಿಯಾಗಿದೆ. ನಮ್ಮ ಮ್ಯಾನೇಜರ್ ಲೊಕೇಶನ್ ಪಿನ್ ಮತ್ತು ಬ್ರೋಷರ್ ಅನ್ನು ವಾಟ್ಸಾಪ್‌ನಲ್ಲಿ ಕಳುಹಿಸುತ್ತಾರೆ. ವಾಯು ಇನ್‌ಫ್ರಾಗೆ ಧನ್ಯವಾದಗಳು!",
        expectedLead: "ತುಂಬಾ ಧನ್ಯವಾದಗಳು.",
        phoneticLead: "Tumba dhanyavaadagalu (Thank you very much)."
      }
    ]
  },
  'hi-IN': {
    name: 'Hindi (हिंदी)',
    turns: [
      {
        step: 1,
        agentText: "नमस्ते! मैं वायु इंफ्रा से बात कर रही हूँ। बेंगलुरु इंटरनेशनल एयरपोर्ट के पास हमारे एयरोट्रोपोलिस विला प्लॉट्स के बारे में आपकी इन्क्वायरी मिली थी। क्या आप इन्वेस्टमेंट के लिए देख रहे हैं या रहने के लिए?",
        expectedLead: "मैं इन्वेस्टमेंट के लिए प्लॉट देख रहा हूँ।",
        phoneticLead: "Main investment ke liye plot dekh raha hoon."
      },
      {
        step: 2,
        agentText: "बहुत बढ़िया! हमारे गेटेड कम्युनिटी प्लॉट्स 50 से 60 लाख के बजट में 40 से ज्यादा लग्जरी सुविधाओं के साथ उपलब्ध हैं। क्या यह बजट आपके लिए उपयुक्त है?",
        expectedLead: "हाँ, 50 से 60 लाख का बजट ठीक है।",
        phoneticLead: "Haan, 50 se 60 lakh ka budget theek hai."
      },
      {
        step: 3,
        agentText: "शानदार! आप कब तक प्रॉपर्टी फाइनल करने की योजना बना रहे हैं?",
        expectedLead: "अगले एक या दो महीने में।",
        phoneticLead: "Agle ek ya do mahine mein."
      },
      {
        step: 4,
        agentText: "समझ गई। हमारे एयरोट्रोपोलिस प्रोजेक्ट को साक्षात देखने के लिए क्या आप इस रविवार सुबह 11:00 बजे साइट विजिट के लिए आ सकते हैं?",
        expectedLead: "हाँ, रविवार सुबह 11 बजे ठीक रहेगा।",
        phoneticLead: "Haan, ravivaar subah 11 baje theek rahega."
      },
      {
        step: 5,
        agentText: "बहुत खूब! आपकी साइट विजिट इस रविवार सुबह 11 बजे के लिए शेड्यूल कर दी गई है। हमारे रिलेशनशिप मैनेजर आपको लोकेशन पिन और ब्रोशर व्हाट्सएप पर भेज देंगे। वायु इंफ्रा से जुड़ने के लिए धन्यवाद!",
        expectedLead: "धन्यवाद, रविवार को मिलते हैं।",
        phoneticLead: "Dhanyawaad, ravivaar ko milte hain."
      }
    ]
  },
  'te-IN': {
    name: 'Telugu (తెలుగు)',
    turns: [
      {
        step: 1,
        agentText: "నమస్కారం! నేను వాయు ఇన్‌ఫ్రా నుండి మాట్లాడుతున్నాను. బెంగళూరు అంతర్జాతీయ విమానాశ్రయం సమీపంలోని మా ఏరోట్రోపోలిస్ విల్లా ప్లాట్ల గురించి మీరు ఎంక్వైరీ చేశారు. మీరు ఇన్వెస్ట్‌మెంట్ కోసం చూస్తున్నారా లేక స్వంత ఇల్లు కట్టుకోవడానికా?",
        expectedLead: "నేను ఇన్వెస్ట్‌మెంట్ కోసం చూస్తున్నాను.",
        phoneticLead: "Nenu investment kosam choostunnanu."
      },
      {
        step: 2,
        agentText: "చాలా మంచిది! మా గేటెడ్ కమ్యూనిటీ ప్లాట్లు 50 నుండి 60 లక్షల బడ్జెట్‌లో 40కి పైగా లగ్జరీ సదుపాయాలతో అందుబాటులో ఉన్నాయి. ఈ బడ్జెట్ మీకు సరిపోతుందా?",
        expectedLead: "అవును, 50 నుండి 60 లక్షల బడ్జెట్ సరిపోతుంది.",
        phoneticLead: "Avunu, 50 nundi 60 lakshala budget saripotundi."
      },
      {
        step: 3,
        agentText: "మంచిది! మీరు ఎప్పుడు ప్రాపర్టీని ఫైనలైజ్ చేయాలనుకుంటున్నారు?",
        expectedLead: "వచ్చే 1 లేదా 2 నెలల్లో.",
        phoneticLead: "Vacche 1 leda 2 nelallo."
      },
      {
        step: 4,
        agentText: "ఖచ్చితంగా. మా ఏరోట్రోపోలిస్ ప్రాజెక్ట్‌ను స్వయంగా చూడటానికి ఈ ఆదివారం ఉదయం 11:00 గంటలకు సైట్ విజిట్‌కి మీరు రాగలరా?",
        expectedLead: "అవును, ఆదివారం ఉదయం 11 గంటలు బాగుంటుంది.",
        phoneticLead: "Avunu, aadivaaram udayam 11 gantalu baaguntundi."
      },
      {
        step: 5,
        agentText: "చాలా సంతోషం! మీ సైట్ విజిట్ ఆదివారం ఉదయం 11 గంటలకు కన్ఫర్మ్ చేయబడింది. మా CRM మేనేజర్ లొకేషన్ పిన్ మరియు బ్రోచర్ వాట్సాప్‌లో పంపిస్తారు. వాయు ಇన్‌ఫ్రాని సంప్రదించినందుకు ధన్యవాదాలు!",
        expectedLead: "చాలా ధన్యవాదాలు.",
        phoneticLead: "Chala dhanyavaadalu."
      }
    ]
  },
  'ta-IN': {
    name: 'Tamil (தமிழ்)',
    turns: [
      {
        step: 1,
        agentText: "வணக்கம்! நான் வாயு இன்ஃப்ராவிலிருந்து பேசுகிறேன். பெங்களூரு சர்வதேச விமான நிலையம் அருகிலுள்ள எங்கள் ஏரோட்ரோபோலிஸ் வில்லா ப்ளாட்டுகள் குறித்து நீங்கள் விசாரித்திருந்தீர்கள். நீங்கள் முதலீட்டிற்காக பார்க்கிறீர்களா அல்லது சொந்த உபயோகத்திற்கா?",
        expectedLead: "நான் முதலீட்டிற்காக ப்ளாட் பார்க்கிறேன்.",
        phoneticLead: "Naan mudaleettirkaaga plot paarkiren."
      },
      {
        step: 2,
        agentText: "மிகவும் சிறப்பு! எங்கள் கேடட் கம்யூனிட்டி ப்ளாட்டுகள் 50 முதல் 60 லட்சம் பட்ஜெட்டில் 40-க்கும் மேற்பட்ட சொகுசு வசதிகளுடன் உள்ளன. இந்த பட்ஜெட் உங்களுக்குப் பொருத்தமாக இருக்குமா?",
        expectedLead: "ஆம், 50 முதல் 60 லட்சம் சரி.",
        phoneticLead: "Aam, 50 mudhal 60 latcham sari."
      },
      {
        step: 3,
        agentText: "அருமை! நீங்கள் எப்போது இறுதி செய்ய திட்டமிட்டுள்ளீர்கள்?",
        expectedLead: "அடுத்த 1 அல்லது 2 மாதங்களில்.",
        phoneticLead: "Adutha 1 alladhu 2 maadhagalil."
      },
      {
        step: 4,
        agentText: "நிச்சயமாக. எங்கள் ஏரோட்ரோபோலிஸ் திட்டத்தை நேரில் பார்க்க, இந்த ஞாயிற்றுக்கிழமை காலை 11:00 மணிக்கு சைட் விசிட் வர முடியுமா?",
        expectedLead: "ஆம், ஞாயிறு காலை 11 மணி வசதியானது.",
        phoneticLead: "Aam, gnaayiru kaalai 11 mani vasadhiyaanathu."
      },
      {
        step: 5,
        agentText: "மிக்க மகிழ்ச்சி! இந்த ஞாயிறு காலை 11 மணிக்கு உங்கள் சைட் விசிட் பதிவு செய்யப்பட்டுள்ளது. எங்கள் மேலாளர் லொகேஷன் மற்றும் பிரசுரத்தை வாட்ஸ்அப்பில் அனுப்புவார். வாயு இன்ஃப்ராவைத் தொடர்பு கொண்டதற்கு நன்றி!",
        expectedLead: "மிக்க நன்றி.",
        phoneticLead: "Mikka nandri."
      }
    ]
  }
};

// HTTP Request Handler
const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host}`);
  const pathname = parsedUrl.pathname;

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, api-subscription-key');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (pathname === '/api/status' && req.method === 'GET') {
    const key = getSarvamKey();
    return sendJson(res, 200, {
      configured: Boolean(key && key.length > 5),
      keyMasked: key ? `${key.slice(0, 4)}...${key.slice(-4)}` : '',
      languages: Object.keys(SCRIPTS).map(k => ({ code: k, name: SCRIPTS[k].name }))
    });
  }

  if (pathname === '/api/save-key' && req.method === 'POST') {
    try {
      const { apiKey } = await readJsonBody(req);
      if (typeof apiKey !== 'string' || apiKey.trim().length < 8) {
        return sendJson(res, 400, { error: 'Please provide a valid Sarvam AI API Key' });
      }
      const saved = saveSarvamKey(apiKey);
      return sendJson(res, 200, { success: true, masked: `${saved.slice(0, 4)}...${saved.slice(-4)}` });
    } catch (e) {
      return sendJson(res, 400, { error: e.message });
    }
  }

  if (pathname === '/api/scripts' && req.method === 'GET') {
    const lang = parsedUrl.searchParams.get('lang') || 'en-IN';
    return sendJson(res, 200, SCRIPTS[lang] || SCRIPTS['en-IN']);
  }

  if (pathname === '/api/process-turn' && req.method === 'POST') {
    try {
      const { transcript, currentStage, state, language_code, speaker, pace, pitch, history } = await readJsonBody(req);
      if (typeof transcript !== 'string' || !transcript.trim()) {
        return sendJson(res, 400, { error: 'transcript is required' });
      }
      const apiKey = getSarvamKey();
      if (!apiKey) {
        return sendJson(res, 401, { error: 'Sarvam API Key missing' });
      }

      const lang = LANG_NAMES[language_code] ? language_code : 'en-IN';
      const langName = LANG_NAMES[lang];
      const evalResult = dialogManager.evaluateTurn(transcript, currentStage, state || {}, lang);

      const systemPrompt = `You are a sales qualification agent for Vayu Infra's Aerotropolis project.
PROJECT FACTS:
- Gated community villa plots in North Bangalore near Bangalore International Airport (Devanahalli).
- Pricing starts around 50 to 60 Lakhs with BIAAPA approvals and 40+ amenities.
- Site visits are arranged for this Sunday around 11:00 AM; location pin and brochure are sent via WhatsApp.
- Flexible bank installment options are available.

RULES:
1. Reply exclusively in ${langName}.
2. Answer the caller's input directly in under 2 short sentences (max 30 words).
3. Handle objections (low budget -> installments; other location -> Airport corridor appreciation; Sunday busy -> Saturday/next weekend).
4. If caller says STOP or is not interested, apologize politely and end cleanly.
5. For off-topic questions, state you are calling regarding Vayu Infra plots and redirect.
6. Guide qualified callers toward confirming a site visit this Sunday around 11:00 AM.`;

      const messages = [{ role: 'system', content: systemPrompt }];
      if (Array.isArray(history)) {
        history.slice(-4).forEach((h) => {
          if (h && typeof h.text === 'string') {
            messages.push({ role: h.role === 'agent' ? 'assistant' : 'user', content: h.text });
          }
        });
      }
      messages.push({ role: 'user', content: transcript.trim() });

      let botReply = '';
      try {
        botReply = await callSarvamLLM(apiKey, { messages });
      } catch (llmErr) {
        console.warn('LLM fallback to rule engine:', llmErr.message);
        botReply = evalResult.botReply;
      }

      botReply = (botReply || evalResult.botReply).replace(/^["']|["']$/g, '').trim();

      const ttsRes = await callSarvamTTS(apiKey, {
        text: botReply,
        language_code: lang,
        speaker: speaker || getDefaultSpeakerForLang(lang),
        pace: pace || 1.0,
        pitch: pitch || 0
      });

      return sendJson(res, 200, {
        valid: evalResult.valid,
        reason: evalResult.reason,
        botReply,
        nextStage: evalResult.nextStage,
        attributes: evalResult.attributes,
        endCall: evalResult.endCall,
        clarifyAttempts: evalResult.clarifyAttempts,
        audioBase64: ttsRes.audios && ttsRes.audios[0] ? ttsRes.audios[0] : null
      });
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  if (pathname === '/api/tts' && req.method === 'POST') {
    try {
      const { text, language_code, speaker, pace, pitch, apiKey: clientKey } = await readJsonBody(req);
      if (typeof text !== 'string' || !text.trim()) {
        return sendJson(res, 400, { error: 'text is required' });
      }
      const apiKey = clientKey || getSarvamKey();
      if (!apiKey) {
        return sendJson(res, 401, { error: 'Sarvam API Key missing. Configure .env or enter in UI.' });
      }
      const result = await callSarvamTTS(apiKey, { text, language_code, speaker, pace, pitch });
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 500, { error: err.message });
    }
  }

  if (pathname === '/api/stt' && req.method === 'POST') {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 10 * 1024 * 1024) {
        req.destroy();
        return sendJson(res, 413, { error: 'Audio payload exceeds 10MB limit' });
      }
      chunks.push(chunk);
    });
    req.on('end', async () => {
      try {
        const rawBuffer = Buffer.concat(chunks);
        const lang = req.headers['x-language-code'] || 'unknown';
        const apiKey = req.headers['x-sarvam-key'] || getSarvamKey();
        if (!apiKey) return sendJson(res, 401, { error: 'Sarvam API Key missing' });
        const result = await callSarvamSTT(apiKey, { audioBuffer: rawBuffer, filename: 'user_mic.wav', language_code: lang });
        return sendJson(res, 200, result);
      } catch (err) {
        return sendJson(res, 500, { error: err.message });
      }
    });
    return;
  }

  if (pathname === '/api/save-recording' && req.method === 'POST') {
    const lang = String(req.headers['x-language'] || 'call').replace(/[^a-zA-Z0-9_-]/g, '');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `Vayu_Infra_Call_${lang}_${timestamp}.wav`;
    const targetPath = path.join(RECORDINGS_DIR, filename);

    const fileStream = fs.createWriteStream(targetPath);
    req.pipe(fileStream);
    fileStream.on('finish', () => sendJson(res, 200, { success: true, filename, downloadUrl: `/recordings/${encodeURIComponent(filename)}` }));
    fileStream.on('error', (e) => sendJson(res, 500, { error: e.message }));
    return;
  }

  if (pathname.startsWith('/recordings/')) {
    const fileName = path.basename(decodeURIComponent(pathname.replace('/recordings/', '')));
    const filePath = path.join(RECORDINGS_DIR, fileName);
    if (filePath.startsWith(RECORDINGS_DIR) && fs.existsSync(filePath)) {
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Disposition': `attachment; filename="${fileName}"` });
      fs.createReadStream(filePath).pipe(res);
      return;
    }
  }

  const safePath = pathname === '/' ? '/index.html' : pathname;
  const publicFile = path.resolve(PUBLIC_DIR, `.${safePath}`);
  if (publicFile.startsWith(PUBLIC_DIR) && fs.existsSync(publicFile) && fs.statSync(publicFile).isFile()) {
    const ext = path.extname(publicFile);
    const contentTypes = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.wav': 'audio/wav',
      '.mp3': 'audio/mpeg'
    };
    res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'application/octet-stream' });
    fs.createReadStream(publicFile).pipe(res);
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[voice-studio] listening on http://localhost:${PORT} (sarvam_key=${getSarvamKey() ? 'configured' : 'missing'})`);
});
