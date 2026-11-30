import { LanguageCode, VoiceState } from './types';

export interface UiStrings {
  brand: string;
  tagline: string;
  noLoginNote: string;
  nav: {
    welcome: string;
    journey: string;
    conversation: string;
    supermarket: string;
    staffPortal: string;
  };
  controls: {
    speak: string;
    stopListening: string;
    stopSpeaking: string;
    replay: string;
    correct: string;
    back: string;
    changeLanguage: string;
    moreOptions: string;
    fewerOptions: string;
    retryMic: string;
    typeInstead: string;
    endKioskSession: string;
    signIn: string;
    signOut: string;
    kioskPreview: string;
    mobilePreview: string;
    voiceSimulation: string;
    simulateOffline: string;
    goOnline: string;
  };
  voiceStates: Record<VoiceState, string>;
  welcome: {
    heading: string;
    subtext: string;
    chooseLanguage: string;
    primaryChoicesTitle: string;
    journeyTitle: string;
    journeyDesc: string;
    conversationTitle: string;
    conversationDesc: string;
    supermarketTitle: string;
    supermarketDesc: string;
    spokenGreeting: string;
  };
  journey: {
    title: string;
    whereToLabel: string;
    whereToPlaceholder: string;
    pasteAddress: string;
    manualPasteHint: string;
    luggageQuestion: string;
    priorityQuestion: string;
    priorityCost: string;
    priorityWait: string;
    priorityWalk: string;
    ambiguityPrompt: string;
    confirmConsequential: string;
    compareHeading: string;
    recommendedLabel: string;
    chooseOption: string;
    selectedLabel: string;
    continueMobileQr: string;
    printSlip: string;
    providerHandoff: string;
    demoNoBooking: string;
    trainSearchTab: string;
    providersTab: string;
    transportTab: string;
  };
  conversation: {
    title: string;
    subtitle: string;
    autoDriver: string;
    shopStaff: string;
    localHelper: string;
    travellerSpeaks: string;
    otherSpeaks: string;
    suggestedPhrases: string;
    agreementTitle: string;
    neverAutoAccept: string;
    confirmBoth: string;
    agreementRecorded: string;
  };
  supermarket: {
    title: string;
    selectStore: string;
    scanEntrance: string;
    entranceUnknown: string;
    searchPlaceholder: string;
    stockedHeading: string;
    unavailableHeading: string;
    unverifiedWarning: string;
    askShopStaff: string;
  };
  handoff: {
    title: string;
    expiryNotice: string;
    privacyNotice: string;
    copyLink: string;
    copied: string;
    deleteShared: string;
    deletedMsg: string;
    expiredTitle: string;
    expiredBody: string;
    restoredBanner: string;
  };
  offline: {
    bannerTitle: string;
    bannerBody: string;
    lastSavedHeading: string;
    noSavedYet: string;
    disabledAction: string;
  };
  inactivity: {
    title: string;
    body: string;
    extendBtn: string;
    endNowBtn: string;
  };
  escalation: {
    title: string;
    body: string;
    requestStaffBtn: string;
    staffRequestedAck: string;
  };
  demoSlipInvalid: string;
}

export const UI_STRINGS: Record<LanguageCode, UiStrings> = {
  en: {
    brand: 'Vaani Vantena',
    tagline: 'Voice & touch guidance in English, Hindi, and Telugu',
    noLoginNote: 'Basic help requires no login.',
    nav: {
      welcome: 'Home',
      journey: 'Journey Assistant',
      conversation: 'Conversation Help',
      supermarket: 'Supermarket Guide',
      staffPortal: 'Staff Updates (Prototype Protection)',
    },
    controls: {
      speak: 'Tap to Speak',
      stopListening: 'Stop Listening',
      stopSpeaking: 'Stop Voice',
      replay: 'Replay',
      correct: 'Correct',
      back: 'Back',
      changeLanguage: 'Language',
      moreOptions: 'More Options',
      fewerOptions: 'Fewer Options',
      retryMic: 'Retry Microphone',
      typeInstead: 'Type Instead',
      endKioskSession: 'End Kiosk Session',
      signIn: 'Sign In',
      signOut: 'Sign Out',
      kioskPreview: 'Kiosk Mode',
      mobilePreview: 'Mobile Mode',
      voiceSimulation: 'Voice Simulation',
      simulateOffline: 'Offline Preview',
      goOnline: 'Back Online',
    },
    voiceStates: {
      idle: 'Idle',
      listening: 'Listening',
      processing: 'Processing',
      speaking: 'Speaking',
      needs_clarification: 'Needs Clarification',
    },
    welcome: {
      heading: 'Where can we guide you today?',
      subtext:
        'Speak naturally in English, Hindi, Telugu, or mixed speech—or tap any large button below.',
      chooseLanguage: 'Choose your language (touch or say English, Hindi, Telugu)',
      primaryChoicesTitle: 'Start with one of three helpers',
      journeyTitle: 'Journey Assistant',
      journeyDesc: 'Compare bus, auto, cab, trains, and terminal walking directions.',
      conversationTitle: 'Conversation Help',
      conversationDesc: 'Speak with auto drivers, shop staff, or local helpers across languages.',
      supermarketTitle: 'Supermarket Guide',
      supermarketDesc: 'Find items by name or description, check price, stock, and aisle map.',
      spokenGreeting:
        'Welcome to Vaani Vantena. Tap Journey Assistant, Conversation Help, or Supermarket Guide, or tap the microphone to speak.',
    },
    journey: {
      title: 'Journey Assistant',
      whereToLabel: 'Where do you want to go?',
      whereToPlaceholder: 'Say or type e.g. "River Hostel with two bags" or "Gandhi"',
      pasteAddress: 'Paste Address',
      manualPasteHint:
        'Clipboard permission was blocked. Paste your address into the box below and tap Use Address.',
      luggageQuestion: 'How many bags are you carrying?',
      priorityQuestion: 'What matters most for this trip?',
      priorityCost: 'Lowest Cost',
      priorityWait: 'Shortest Wait',
      priorityWalk: 'Least Walking',
      ambiguityPrompt: 'More than one place matches. Choose the exact landmark:',
      confirmConsequential: 'Please confirm your destination and luggage before proceeding.',
      compareHeading: 'Compare transport choices (Demo Data)',
      recommendedLabel: 'Recommended for your trip',
      chooseOption: 'Choose This Option',
      selectedLabel: 'Selected Option',
      continueMobileQr: 'Continue on Mobile (QR)',
      printSlip: 'Print Travel Slip',
      providerHandoff: 'Confirm Provider Handoff',
      demoNoBooking: 'Demo only—no booking made.',
      trainSearchTab: 'Train Platforms',
      providersTab: 'Local Helpers & Services',
      transportTab: 'Bus, Auto & Cab',
    },
    conversation: {
      title: 'Conversation Help',
      subtitle: 'Tap either speaker button to translate and speak aloud.',
      autoDriver: 'Auto Driver',
      shopStaff: 'Shop Staff',
      localHelper: 'Local Helper',
      travellerSpeaks: 'Traveller Speaks',
      otherSpeaks: 'Local Speaker Speaks',
      suggestedPhrases: 'Quick phrases',
      agreementTitle: 'Confirm destination & fare with both speakers',
      neverAutoAccept: 'Vaani Vantena never accepts an offer automatically. Both speakers must tap confirm.',
      confirmBoth: 'Record Mutual Agreement',
      agreementRecorded: 'Explicitly agreed fare recorded for your slip.',
    },
    supermarket: {
      title: 'Supermarket Guide',
      selectStore: 'Supported Store',
      scanEntrance: 'Entrance / Marker',
      entranceUnknown: 'Tell us which entrance or aisle marker you are near so we can draw your route.',
      searchPlaceholder: 'Say or type e.g. "Washing liquid below ₹200" or "soap for washing clothes"',
      stockedHeading: 'Available in store',
      unavailableHeading: 'Currently unavailable',
      unverifiedWarning: 'Availability unverified — confirm with shop staff before walking far.',
      askShopStaff: 'Ask Shop Staff about this item',
    },
    handoff: {
      title: 'Continue on Your Mobile',
      expiryNotice: 'Link expires automatically after 30 minutes.',
      privacyNotice: 'Shares only language, destination, preferences, chosen option, and directions. No transcripts, audio, or payment details.',
      copyLink: 'Copy Session Link',
      copied: 'Link Copied',
      deleteShared: 'Delete Shared Journey',
      deletedMsg: 'Shared journey link has been permanently deleted.',
      expiredTitle: 'This shared journey link has expired',
      expiredBody: 'Handoff links expire after 30 minutes for traveller privacy. Start a fresh search below.',
      restoredBanner: 'Journey restored from kiosk QR link.',
    },
    offline: {
      bannerTitle: 'Offline Mode Active',
      bannerBody: 'Fresh searches, live translations, and provider handoffs are disabled until connection returns.',
      lastSavedHeading: 'Last Saved Summary',
      noSavedYet: 'No journey or store summary has been saved on this device yet.',
      disabledAction: 'Unavailable offline',
    },
    inactivity: {
      title: 'Still using this kiosk?',
      body: 'To protect traveller privacy, this screen will clear automatically soon. Any QR link you generated stays valid for 30 minutes.',
      extendBtn: 'Keep My Session Open',
      endNowBtn: 'Clear Kiosk Now',
    },
    escalation: {
      title: 'Need an easier way?',
      body: 'Voice had trouble twice. You can tap a quick option, type below, or alert terminal staff.',
      requestStaffBtn: 'Request Staff Help',
      staffRequestedAck: 'Staff help request logged anonymously. A hub attendant is near Gate 2 Desk.',
    },
    demoSlipInvalid: 'DEMO SLIP — INVALID FOR TRAVEL',
  },

  hi: {
    brand: 'वाणी वन्तेना',
    tagline: 'अंग्रेज़ी, हिन्दी और तेलुगु में आवाज़ व स्पर्श सहायता',
    noLoginNote: 'बुनियादी सहायता के लिए लॉगिन ज़रूरी नहीं।',
    nav: {
      welcome: 'होम',
      journey: 'यात्रा सहायक',
      conversation: 'बातचीत सहायता',
      supermarket: 'सुपरमार्केट गाइड',
      staffPortal: 'स्टाफ अपडेट (प्रोटोटाइप सुरक्षा)',
    },
    controls: {
      speak: 'बोलने के लिए दबाएं',
      stopListening: 'सुनना बंद करें',
      stopSpeaking: 'आवाज़ रोकें',
      replay: 'फिर सुनें',
      correct: 'सुधारें',
      back: 'वापस',
      changeLanguage: 'भाषा',
      moreOptions: 'अधिक विकल्प',
      fewerOptions: 'कम विकल्प',
      retryMic: 'माइक फिर से आज़माएं',
      typeInstead: 'लिखकर बताएं',
      endKioskSession: 'कियोस्क सत्र समाप्त करें',
      signIn: 'साइन इन',
      signOut: 'साइन आउट',
      kioskPreview: 'कियोस्क मोड',
      mobilePreview: 'मोबाइल मोड',
      voiceSimulation: 'वॉइस सिमुलेशन',
      simulateOffline: 'ऑफ़लाइन मोड',
      goOnline: 'ऑनलाइन आएं',
    },
    voiceStates: {
      idle: 'तैयार (Idle)',
      listening: 'सुन रहा है (Listening)',
      processing: 'समझ रहा है (Processing)',
      speaking: 'बोल रहा है (Speaking)',
      needs_clarification: 'स्पष्टीकरण चाहिए (Needs Clarification)',
    },
    welcome: {
      heading: 'आज हम आपकी क्या मदद करें?',
      subtext:
        'हिन्दी, तेलुगु, अंग्रेज़ी या मिली-जुली भाषा में बोलें—या नीचे दिए बड़े बटन दबाएं।',
      chooseLanguage: 'अपनी भाषा चुनें (छूकर या बोलकर)',
      primaryChoicesTitle: 'तीन मुख्य सेवाओं में से चुनें',
      journeyTitle: 'यात्रा सहायक',
      journeyDesc: 'बस, ऑटो, कैब, ट्रेन प्लेटफॉर्म और टर्मिनल का रास्ता जानें।',
      conversationTitle: 'बातचीत सहायता',
      conversationDesc: 'ऑटो चालक, दुकान स्टाफ या स्थानीय मददगार से भाषा अनुवाद के साथ बात करें।',
      supermarketTitle: 'सुपरमार्केट गाइड',
      supermarketDesc: 'नाम या विवरण से सामान खोजें, कीमत, स्टॉक और गलियारे का नक्शा देखें।',
      spokenGreeting:
        'वाणी वन्तेना में स्वागत है। यात्रा सहायक, बातचीत सहायता या सुपरमार्केट गाइड चुनें, या बोलने के लिए माइक दबाएं।',
    },
    journey: {
      title: 'यात्रा सहायक',
      whereToLabel: 'आपको कहाँ जाना है?',
      whereToPlaceholder: 'बोलें या लिखें जैसे "दो बैग के साथ रिवर हॉस्टल" या "गांधी"',
      pasteAddress: 'पता पेस्ट करें',
      manualPasteHint:
        'क्लिपबोर्ड की अनुमति नहीं मिली। नीचे बॉक्स में पता पेस्ट करें और उपयोग करें दबाएं।',
      luggageQuestion: 'आपके पास कितने बैग हैं?',
      priorityQuestion: 'इस यात्रा में सबसे ज़रूरी क्या है?',
      priorityCost: 'सबसे कम किराया',
      priorityWait: 'सबसे कम इंतज़ार',
      priorityWalk: 'सबसे कम पैदल चलना',
      ambiguityPrompt: 'एक से अधिक स्थान मिले। कृपया सही जगह चुनें:',
      confirmConsequential: 'आगे बढ़ने से पहले कृपया गंतव्य और सामान की पुष्टि करें।',
      compareHeading: 'यात्रा विकल्पों की तुलना (डेमो डेटा)',
      recommendedLabel: 'आपकी यात्रा के लिए सबसे उपयुक्त',
      chooseOption: 'यह विकल्प चुनें',
      selectedLabel: 'चुना हुआ विकल्प',
      continueMobileQr: 'मोबाइल पर जारी रखें (QR)',
      printSlip: 'यात्रा पर्ची प्रिंट करें',
      providerHandoff: 'प्रदाता हैंडऑफ की पुष्टि करें',
      demoNoBooking: 'केवल डेमो — कोई बुकिंग नहीं की गई। (Demo only—no booking made.)',
      trainSearchTab: 'ट्रेन प्लेटफॉर्म',
      providersTab: 'स्थानीय सेवाएं',
      transportTab: 'बस, ऑटो और कैब',
    },
    conversation: {
      title: 'बातचीत सहायता',
      subtitle: 'अनुवाद करने और सुनने के लिए वक्ता का बटन दबाएं।',
      autoDriver: 'ऑटो चालक',
      shopStaff: 'दुकान स्टाफ',
      localHelper: 'स्थानीय मददगार',
      travellerSpeaks: 'यात्री बोलें',
      otherSpeaks: 'स्थानीय व्यक्ति बोलें',
      suggestedPhrases: 'सुझाए गए वाक्य',
      agreementTitle: 'दोनों पक्ष गंतव्य और किराए की पुष्टि करें',
      neverAutoAccept: 'वाणी वन्तेना अपने-आप कोई प्रस्ताव स्वीकार नहीं करता। दोनों की पुष्टि आवश्यक है।',
      confirmBoth: 'सहमति दर्ज करें',
      agreementRecorded: 'तय किया गया किराया पर्ची के लिए दर्ज हो गया।',
    },
    supermarket: {
      title: 'सुपरमार्केट गाइड',
      selectStore: 'समर्थित स्टोर',
      scanEntrance: 'प्रवेश / मार्कर',
      entranceUnknown: 'रास्ता दिखाने के लिए बताएं कि आप किस प्रवेश द्वार या मार्कर पर हैं।',
      searchPlaceholder: 'बोलें या लिखें जैसे "200 रुपये से कम कपड़े धोने का लिक्विड"',
      stockedHeading: 'स्टोर में उपलब्ध',
      unavailableHeading: 'फिलहाल अनुपलब्ध',
      unverifiedWarning: 'उपलब्धता सत्यापित नहीं — आगे जाने से पहले स्टाफ से पूछें।',
      askShopStaff: 'इस सामान के बारे में स्टाफ से पूछें',
    },
    handoff: {
      title: 'अपने मोबाइल पर जारी रखें',
      expiryNotice: 'यह लिंक 30 मिनट बाद अपने-आप समाप्त हो जाएगा।',
      privacyNotice: 'केवल भाषा, गंतव्य, पसंद, चुना विकल्प और दिशा साझा होती है। कोई ऑडियो, ट्रांसक्रिप्ट या भुगतान नहीं।',
      copyLink: 'लिंक कॉपी करें',
      copied: 'लिंक कॉपी हो गया',
      deleteShared: 'साझा यात्रा हटाएं',
      deletedMsg: 'साझा यात्रा लिंक स्थायी रूप से हटा दिया गया है।',
      expiredTitle: 'यह साझा यात्रा लिंक समाप्त हो गया है',
      expiredBody: 'यात्री गोपनीयता के लिए लिंक 30 मिनट बाद समाप्त हो जाते हैं। नीचे नई खोज शुरू करें।',
      restoredBanner: 'कियोस्क QR लिंक से यात्रा वापस खुल गई है।',
    },
    offline: {
      bannerTitle: 'ऑफ़लाइन मोड सक्रिय',
      bannerBody: 'नई खोज और बुकिंग तब तक बंद हैं जब तक नेटवर्क वापस नहीं आता।',
      lastSavedHeading: 'अंतिम सहेजा गया सारांश',
      noSavedYet: 'इस डिवाइस पर अभी कोई यात्रा सारांश सहेजा नहीं गया है।',
      disabledAction: 'ऑफ़लाइन में उपलब्ध नहीं',
    },
    inactivity: {
      title: 'क्या आप अभी भी कियोस्क उपयोग कर रहे हैं?',
      body: 'गोपनीयता के लिए स्क्रीन जल्द ही साफ़ हो जाएगी। आपका QR लिंक 30 मिनट तक काम करता रहेगा।',
      extendBtn: 'सत्र जारी रखें',
      endNowBtn: 'अभी स्क्रीन साफ़ करें',
    },
    escalation: {
      title: 'क्या आसान तरीका चाहिए?',
      body: 'दो बार आवाज़ समझने में कठिनाई हुई। आप बटन दबाएं, लिखें या स्टाफ मदद बुलाएं।',
      requestStaffBtn: 'स्टाफ सहायता बुलाएं',
      staffRequestedAck: 'स्टाफ सहायता अनुरोध दर्ज हो गया है। गेट 2 डेस्क पर कर्मी उपलब्ध हैं।',
    },
    demoSlipInvalid: 'डेमो पर्ची — यात्रा के लिए अमान्य (DEMO SLIP — INVALID FOR TRAVEL)',
  },

  te: {
    brand: 'వాణి వంతెన',
    tagline: 'తెలుగు, హిందీ మరియు ఇంగ్లీష్‌లో వాయిస్ & టచ్ సహాయం',
    noLoginNote: 'ప్రాథమిక సహాయానికి లాగిన్ అవసరం లేదు.',
    nav: {
      welcome: 'హోమ్',
      journey: 'ప్రయాణ సహాయకుడు',
      conversation: 'సంభాషణ సహాయం',
      supermarket: 'సూపర్‌మార్కెట్ గైడ్',
      staffPortal: 'స్టాఫ్ అప్‌డేట్స్ (ప్రోటోటైప్ రక్షణ)',
    },
    controls: {
      speak: 'మాట్లాడటానికి నొక్కండి',
      stopListening: 'వినడం ఆపండి',
      stopSpeaking: 'వాయిస్ ఆపండి',
      replay: 'మళ్ళీ వినండి',
      correct: 'సరిచేయండి',
      back: 'వెనక్కి',
      changeLanguage: 'భాష',
      moreOptions: 'మరిన్ని ఎంపికలు',
      fewerOptions: 'తక్కువ ఎంపికలు',
      retryMic: 'మైక్ మళ్ళీ ప్రయత్నించండి',
      typeInstead: 'టైప్ చేయండి',
      endKioskSession: 'కియోస్క్ సెషన్ ముగించండి',
      signIn: 'సైన్ ఇన్',
      signOut: 'సైన్ అవుట్',
      kioskPreview: 'కియోస్క్ మోడ్',
      mobilePreview: 'మొబైల్ మోడ్',
      voiceSimulation: 'వాయిస్ సిమ్యులేషన్',
      simulateOffline: 'ఆఫ్‌లైన్ మోడ్',
      goOnline: 'ఆన్‌లైన్‌కి రండి',
    },
    voiceStates: {
      idle: 'సిద్ధం (Idle)',
      listening: 'వింటోంది (Listening)',
      processing: 'పరిశీలిస్తోంది (Processing)',
      speaking: 'మాట్లాడుతోంది (Speaking)',
      needs_clarification: 'స్పష్టత కావాలి (Needs Clarification)',
    },
    welcome: {
      heading: 'ఈరోజు మీకు ఎలా సహాయం చేయాలి?',
      subtext:
        'తెలుగు, హిందీ, ఇంగ్లీష్ లేదా కలిపిన భాషలో మాట్లాడండి—లేదా కింది పెద్ద బటన్లను నొక్కండి.',
      chooseLanguage: 'మీ భాషను ఎంచుకోండి (నొక్కండి లేదా చెప్పండి)',
      primaryChoicesTitle: 'మూడు ప్రధాన సేవలలో ఒకటి ఎంచుకోండి',
      journeyTitle: 'ప్రయాణ సహాయకుడు',
      journeyDesc: 'బస్సు, ఆటో, క్యాబ్, రైలు ప్లాట్‌ఫారమ్‌లు మరియు నడక దిశలను పోల్చండి.',
      conversationTitle: 'సంభాషణ సహాయం',
      conversationDesc: 'ఆటో డ్రైవర్, షాప్ స్టాఫ్ లేదా స్థానిక సహాయకులతో భాషా అనువాదంతో మాట్లాడండి.',
      supermarketTitle: 'సూపర్‌మార్కెట్ గైడ్',
      supermarketDesc: 'పేరు లేదా వివరంతో వస్తువులు వెతకండి, ధర, స్టాక్ మరియు ఐల్ మ్యాప్ చూడండి.',
      spokenGreeting:
        'వాణి వంతెనకు స్వాగతం. ప్రయాణ సహాయకుడు, సంభాషణ సహాయం లేదా సూపర్‌మార్కెట్ గైడ్ నొక్కండి, లేదా మాట్లాడటానికి మైక్ నొక్కండి.',
    },
    journey: {
      title: 'ప్రయాణ సహాయకుడు',
      whereToLabel: 'మీరు ఎక్కడికి వెళ్లాలనుకుంటున్నారు?',
      whereToPlaceholder: 'చెప్పండి లేదా టైప్ చేయండి ఉదా: "రెండు బ్యాగులతో రివర్ హాస్టల్" లేదా "గాంధీ"',
      pasteAddress: 'చిరునామా పేస్ట్ చేయండి',
      manualPasteHint:
        'క్లిప్‌బోర్డ్ అనుమతి అందలేదు. కింది బాక్స్‌లో చిరునామా పేస్ట్ చేసి ఉపయోగించండి నొక్కండి.',
      luggageQuestion: 'మీ దగ్గర ఎన్ని బ్యాగులు ఉన్నాయి?',
      priorityQuestion: 'ఈ ప్రయాణంలో మీకు ఏది ముఖ్యం?',
      priorityCost: 'తక్కువ ఖర్చు',
      priorityWait: 'తక్కువ వేచి సమయం',
      priorityWalk: 'తక్కువ నడక',
      ambiguityPrompt: 'ఒకటి కంటే ఎక్కువ ప్రదేశాలు సరిపోలాయి. సరైన ల్యాండ్‌మార్క్ ఎంచుకోండి:',
      confirmConsequential: 'ముందుకు వెళ్లే ముందు గమ్యస్థానం మరియు బ్యాగులను నిర్ధారించండి.',
      compareHeading: 'రవాణా ఎంపికల పోలిక (డెమో డేటా)',
      recommendedLabel: 'మీ ప్రయాణానికి సిఫార్సు చేయబడింది',
      chooseOption: 'ఈ ఎంపికను ఎంచుకోండి',
      selectedLabel: 'ఎంచుకున్న ఎంపిక',
      continueMobileQr: 'మొబైల్‌లో కొనసాగండి (QR)',
      printSlip: 'ప్రయాణ స్లిప్ ప్రింట్ చేయండి',
      providerHandoff: 'ప్రొవైడర్ హ్యాండాఫ్ నిర్ధారించండి',
      demoNoBooking: 'డెమో మాత్రమే — బుకింగ్ చేయబడలేదు. (Demo only—no booking made.)',
      trainSearchTab: 'రైలు ప్లాట్‌ఫారమ్‌లు',
      providersTab: 'స్థానిక సేవలు',
      transportTab: 'బస్సు, ఆటో & క్యాబ్',
    },
    conversation: {
      title: 'సంభాషణ సహాయం',
      subtitle: 'అనువదించి వినడానికి ఏదైనా స్పీకర్ బటన్‌ను నొక్కండి.',
      autoDriver: 'ఆటో డ్రైవర్',
      shopStaff: 'షాప్ స్టాఫ్',
      localHelper: 'స్థానిక సహాయకుడు',
      travellerSpeaks: 'ప్రయాణికుడు మాట్లాడండి',
      otherSpeaks: 'స్థానిక వ్యక్తి మాట్లాడండి',
      suggestedPhrases: 'సూచించిన వాక్యాలు',
      agreementTitle: 'ఇద్దరూ గమ్యస్థానం & ఛార్జీని నిర్ధారించండి',
      neverAutoAccept: 'వాణి వంతెన ఎప్పుడూ స్వయంగా ఒప్పుకోదు. ఇద్దరూ నిర్ధారించాలి.',
      confirmBoth: 'పరస్పర ఒప్పందం నమోదు చేయండి',
      agreementRecorded: 'అంగీకరించిన ఛార్జీ మీ స్లిప్ కోసం నమోదైంది.',
    },
    supermarket: {
      title: 'సూపర్‌మార్కెట్ గైడ్',
      selectStore: 'మద్దతు ఉన్న స్టోర్',
      scanEntrance: 'ప్రవేశ ద్వారం / మార్కర్',
      entranceUnknown: 'దారి చూపించడానికి మీరు ఏ ప్రవేశ ద్వారం లేదా మార్కర్ దగ్గర ఉన్నారో ఎంచుకోండి.',
      searchPlaceholder: 'చెప్పండి లేదా టైప్ చేయండి ఉదా: "₹200 లోపు వాషింగ్ లిక్విడ్"',
      stockedHeading: 'స్టోర్‌లో అందుబాటులో ఉంది',
      unavailableHeading: 'ప్రస్తుతం అందుబాటులో లేదు',
      unverifiedWarning: 'అందుబాటు ధృవీకరించబడలేదు — ముందుగా షాప్ స్టాఫ్‌ను అడగండి.',
      askShopStaff: 'ఈ వస్తువు గురించి షాప్ స్టాఫ్‌ను అడగండి',
    },
    handoff: {
      title: 'మీ మొబైల్‌లో కొనసాగండి',
      expiryNotice: 'ఈ లింక్ 30 నిమిషాల తర్వాత స్వయంగా గడువు ముగుస్తుంది.',
      privacyNotice: 'భాష, గమ్యస్థానం, ప్రాధాన్యతలు, ఎంపిక మరియు దిశలు మాత్రమే భాగస్వామ్యం చేయబడతాయి. ఆడియో లేదా చెల్లింపు వివరాలు లేవు.',
      copyLink: 'లింక్ కాపీ చేయండి',
      copied: 'లింక్ కాపీ అయింది',
      deleteShared: 'భాగస్వామ్య ప్రయాణాన్ని తొలగించండి',
      deletedMsg: 'భాగస్వామ్య ప్రయాణ లింక్ శాశ్వతంగా తొలగించబడింది.',
      expiredTitle: 'ఈ భాగస్వామ్య ప్రయాణ లింక్ గడువు ముగిసింది',
      expiredBody: 'ప్రయాణికుల గోప్యత కోసం లింకులు 30 నిమిషాల్లో ముగుస్తాయి. కింద కొత్త శోధన ప్రారంభించండి.',
      restoredBanner: 'కియోస్క్ QR లింక్ నుండి ప్రయాణం పునరుద్ధరించబడింది.',
    },
    offline: {
      bannerTitle: 'ఆఫ్‌లైన్ మోడ్ సక్రియం',
      bannerBody: 'నెట్‌వర్క్ వచ్చే వరకు కొత్త శోధనలు మరియు బుకింగ్‌లు నిలిపివేయబడ్డాయి.',
      lastSavedHeading: 'చివరిగా సేవ్ చేసిన సారాంశం',
      noSavedYet: 'ఈ పరికరంలో ఇంకా ఏ ప్రయాణ సారాంశం సేవ్ కాలేదు.',
      disabledAction: 'ఆఫ్‌లైన్‌లో అందుబాటులో లేదు',
    },
    inactivity: {
      title: 'మీరు ఇంకా కియోస్క్ ఉపయోగిస్తున్నారా?',
      body: 'గోప్యత కోసం స్క్రీన్ త్వరలో క్లియర్ అవుతుంది. మీ QR లింక్ 30 నిమిషాల వరకు పనిచేస్తుంది.',
      extendBtn: 'సెషన్ కొనసాగించండి',
      endNowBtn: 'ఇప్పుడే క్లియర్ చేయండి',
    },
    escalation: {
      title: 'సులభమైన మార్గం కావాలా?',
      body: 'వాయిస్ రెండుసార్లు అర్థం కాలేదు. కింది బటన్ నొక్కండి, టైప్ చేయండి లేదా స్టాఫ్ సహాయం కోరండి.',
      requestStaffBtn: 'స్టాఫ్ సహాయం కోరండి',
      staffRequestedAck: 'స్టాఫ్ సహాయ అభ్యర్థన నమోదైంది. గేట్ 2 డెస్క్ వద్ద సిబ్బంది ఉన్నారు.',
    },
    demoSlipInvalid: 'డెమో స్లిప్ — ప్రయాణానికి చెల్లదు (DEMO SLIP — INVALID FOR TRAVEL)',
  },
};

export const LANGUAGE_LABELS: Record<LanguageCode, { native: string; english: string; bcp47: string }> = {
  en: { native: 'English', english: 'English', bcp47: 'en-IN' },
  hi: { native: 'हिन्दी', english: 'Hindi', bcp47: 'hi-IN' },
  te: { native: 'తెలుగు', english: 'Telugu', bcp47: 'te-IN' },
};
