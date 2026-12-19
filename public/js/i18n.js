export const TRANSLATIONS = {
  en: {
    brand: {
      name: "CHISYAN",
      tagline: "Smart Evaporative Cooling",
    },
    nav: {
      groups: {
        main: "Main",
        monitoring: "Monitoring & Insights",
        discover: "Discover Chisyan",
        settings: "Settings",
      },
      dashboard: "Dashboard",
      sensors: "Sensor Details",
      analytics: "Graphs & Analytics",
      performance: "Cooling Performance",
      alerts: "Alerts & Notifications",
      about: "About Chisyan",
      howItWorks: "How It Works",
      impact: "Environmental Impact",
      why: "Why Chisyan?",
      settings: "Settings",
      collapse: "Collapse sidebar",
      expand: "Expand sidebar",
      openMenu: "Open navigation menu",
      closeMenu: "Close navigation menu",
    },
    status: {
      connected: "Connected",
      connecting: "Connecting",
      disconnected: "Disconnected",
      error: "Error",
      live: "Live",
      lastKnown: "Last known",
      noData: "No data",
      normal: "Normal",
      warning: "Warning",
      critical: "Critical",
      fault: "Sensor fault",
      simulated: "Simulated data",
      simShort: "SIM",
      espToast: "ESP32 {s} · Updated {t}",
    },
    lock: {
      prompt: "Enter the 4-digit PIN displayed on the CHISYAN LCD screen.",
      hint: "Enter 4-digit PIN",
      checking: "Checking PIN…",
      clear: "Clear",
      wrong: "Wrong PIN",
      wrongLeft: "Wrong PIN · {n} attempts left",
      rateLimited: "Too many attempts. Wait {s}s.",
      offline: "Unable to reach the CHISYAN server.",
      defaultNote: "Waiting for ESP32 LCD PIN — using configured default PIN.",
      esp32Note: "Protected by active ESP32 LCD screen PIN.",
    },
    dashboard: {
      heading: "Environmental Monitoring",
      temperature: "Temperature",
      humidity: "Humidity",
      moisture: "Moisture",
      updatedAt: "Last updated: {t}",
      staleBanner: "ESP32 disconnected. Showing last known readings from {t}.",
      noHardwareBanner: "No ESP32 readings received yet. Connect your ESP32 to begin live monitoring.",
      simBanner: "Displaying simulated test readings — not live ESP32 hardware data.",
      serverErrorBanner: "Unable to contact backend server. Retrying…",
    },
    sensors: {
      title: "Sensor Details",
      subtitle: "Current reading, recorded range, and historical trend for each sensor.",
      backToDashboard: "← Back to Dashboard",
      tabTemp: "Temperature",
      tabHum: "Humidity",
      tabMoist: "Moisture",
      current: "Current Reading",
      unit: "Unit",
      status: "Status",
      min: "Recorded Min (24h)",
      max: "Recorded Max (24h)",
      lastUpdated: "Last Updated",
      trendTitle: "Recorded History (Last 24 Hours)",
      outsideRef: "Outside Reference Sensor",
      rawAdc: "Raw Moisture ADC (GPIO 32)",
      faultText: "Sensor disconnected or returning invalid readings.",
      tempNormal: "Within configured temperature threshold.",
      tempHigh: "Above configured threshold ({t} °C).",
      humNormal: "Within configured humidity range.",
      humLow: "Below configured minimum ({t}%).",
      humHigh: "Above configured maximum ({t}%).",
      moistNormal: "Cooling medium moisture is above threshold.",
      moistLow: "Below configured moisture threshold ({t}%).",
    },
    analytics: {
      title: "Graphs & Analytics",
      subtitle: "Historical readings recorded directly from the ESP32 database.",
      range1h: "Last hour",
      range6h: "Last 6 hours",
      range24h: "Last 24 hours",
      range7d: "Last 7 days",
      combinedToggle: "Combined Trend View",
      individualView: "Separate Graphs",
      tempGraph: "Temperature (°C)",
      humGraph: "Humidity (%)",
      moistGraph: "Moisture (%)",
      combinedGraph: "Multi-Sensor Trend",
      insideTemp: "Inside Temp (°C)",
      outsideTemp: "Outside Temp (°C)",
      insideHum: "Inside Humidity (%)",
      outsideHum: "Outside Humidity (%)",
      moisture: "Foam Moisture (%)",
      samples: "{n} recorded sample(s)",
      emptyTitle: "No recorded data for this time range",
      emptyDesc: "Historical graphs populate strictly from real ESP32 readings saved in SQLite. No fabricated data is generated.",
      loadSampleBtn: "Load Sample Test Data (Simulated)",
      loadSampleDone: "Loaded 24 simulated sample readings (clearly labeled).",
      loadSampleErr: "Could not load sample test data.",
    },
    performance: {
      title: "Cooling Performance",
      subtitle: "Measured comparison between the outside reference air and inside cooling chamber.",
      measuredSection: "Measured Results",
      refTemp: "Outside Reference",
      insideTemp: "Inside Chamber",
      tempDiff: "Temperature Difference (ΔT)",
      avgDiff: "Average ΔT (24h)",
      trendTitle: "Measured Cooling Trend (Last 24 Hours)",
      noteCooler: "Inside air measured {d} °C cooler than the outside reference sensor.",
      noteWarmer: "Inside air measured {d} °C warmer than the outside reference sensor.",
      noteEqual: "Inside and outside temperatures are currently equal.",
      noteMissingBoth: "Both the inside (GPIO 4) and outside (GPIO 16) temperature sensors must provide valid readings to verify temperature reduction.",
      noteSingleOnly: "Only one temperature sensor reading is currently available. A single sensor cannot independently prove cooling reduction caused by CHISYAN.",
      theorySection: "Measured Data vs. Scientific Principle",
      theoryBody: "Evaporative cooling lowers air temperature when water absorbs latent heat during evaporation. Actual temperature reduction depends strongly on ambient relative humidity, airflow, and foam wetness. All numbers above come strictly from recorded sensors; no theoretical drop is presented as a measured result.",
      noChartTitle: "No comparative temperature measurements yet",
      noChartDesc: "Once both DHT11 sensors transmit valid readings, the measured ΔT trend will appear here.",
    },
    alerts: {
      title: "Alerts & Notifications",
      subtitle: "Live sensor threshold checks, hardware connectivity warnings, and logged events.",
      activeTitle: "Active Status",
      historyTitle: "Recent Logged Events",
      configureLink: "Configure Thresholds →",
      allNormalTitle: "All monitored readings are within configured thresholds",
      allNormalDesc: "ESP32 is connected and reporting valid data.",
      noHistory: "No alert transitions have been logged yet.",
      codes: {
        ESP32_DISCONNECTED: {
          title: "ESP32 Disconnected",
          desc: "No readings have been received from the ESP32 hardware yet.",
        },
        ESP32_STALE: {
          title: "ESP32 Communication Lost",
          desc: "Last reading is {v}s old (limit {t}s). Displayed values are last known, not live.",
        },
        TANK_EMPTY_LOCKOUT: {
          title: "Empty Water Tank Lockout",
          desc: "Pump and mist actuators were locked to prevent dry running. Refill the tank before resetting.",
        },
        INSIDE_SENSOR_FAULT: {
          title: "Inside DHT11 Sensor Fault",
          desc: "Invalid or missing reading from inside temperature/humidity sensor (GPIO 4).",
        },
        OUTSIDE_SENSOR_FAULT: {
          title: "Outside DHT11 Sensor Fault",
          desc: "Invalid or missing reading from outside reference sensor (GPIO 16).",
        },
        TEMP_HIGH: {
          title: "Temperature Above Threshold",
          desc: "Inside reading {v} °C exceeds configured threshold ({t} °C).",
        },
        HUMIDITY_HIGH: {
          title: "Humidity Above Configured Range",
          desc: "Inside humidity {v}% exceeds configured maximum ({t}%).",
        },
        HUMIDITY_LOW: {
          title: "Humidity Below Configured Range",
          desc: "Inside humidity {v}% is below configured minimum ({t}%).",
        },
        MOISTURE_LOW: {
          title: "Foam Moisture Below Threshold",
          desc: "Moisture reading {v}% is below configured threshold ({t}%).",
        },
        MIST_RH_PAUSED: {
          title: "High Outside Humidity — Mist Paused",
          desc: "Outside humidity {v}% reached mist cutoff ({t}%), where evaporative cooling becomes less effective.",
        },
      },
    },
    about: {
      title: "About Chisyan",
      subtitle: "Combining traditional Nepali evaporative cooling knowledge with practical environmental monitoring.",
      s1Title: "What Chisyan Is",
      s1Body: "Chisyan is a smart evaporative cooling prototype designed to help store fresh produce in a cooler environment using natural water evaporation instead of vapor-compression refrigeration.",
      s2Title: "The Problem It Addresses",
      s2Body: "In many farming communities across Nepal, reliable grid power and expensive electric refrigerators are not always practical for small-scale post-harvest vegetable storage, leading to avoidable heat-related spoilage.",
      s3Title: "Traditional Knowledge Meets Modern Sensing",
      s3Body: "Traditional clay pots and wet-fabric coolers have cooled water and food for generations. Chisyan applies that same physical principle using a wetted outer cooling medium, paired with an ESP32 microcontroller and environmental sensors so users can monitor conditions reliably.",
      s4Title: "Potential Applications",
      s4Items: [
        "Small-scale vegetable and produce storage for Nepali farmers.",
        "Rural households and community collection points with limited refrigeration access.",
        "Educational demonstrations of thermodynamics and sustainable engineering.",
        "Low-cost agricultural pilots evaluating evaporative cooling performance in local climates.",
      ],
    },
    howItWorks: {
      title: "How It Works",
      subtitle: "The science of evaporative cooling and the hardware inside the CHISYAN prototype.",
      diagramTitle: "Evaporative Cooling Mechanism",
      warmAir: "Warm Outside Air",
      cooledChamber: "Cooled Inner Chamber",
      vapor: "Water Vapor (Heat Absorbed)",
      wetFoam: "Wetted Outer Foam",
      steps: [
        { title: "Water on the Surface", desc: "Water saturates the outer floral foam layer surrounding the sealed cooling chamber." },
        { title: "Heat Absorption", desc: "As water evaporates into drier surrounding air, it absorbs latent heat energy from the foam and chamber walls." },
        { title: "Air Cooling Effect", desc: "Under suitable humidity conditions, heat removal helps reduce the temperature inside the chamber." },
        { title: "Continuous Monitoring", desc: "The ESP32 reads temperature, humidity, and moisture sensors to track conditions and manage misting and pump cycles." },
      ],
      hwTitle: "Prototype Hardware Components",
      hwSub: "Exact ESP32 pin mapping from the CHISYAN hardware specification.",
      colComponent: "Component",
      colPin: "ESP32 GPIO",
      colRole: "Role",
      components: [
        ["ESP32 Microcontroller", "Main Board", "Reads sensors, runs safety interlocks, displays LCD PIN, posts readings over Wi-Fi."],
        ["Inside DHT11", "GPIO 4", "Measures cooling chamber temperature (°C) and relative humidity (%)."],
        ["Outside DHT11", "GPIO 16", "Measures ambient outside temperature and humidity for ΔT comparison and mist cutoff."],
        ["Moisture Sensor (ADC1 + Pulsed VCC)", "GPIO 32 / GPIO 27", "Measures outer cooling foam wetness while pulsing power to reduce probe corrosion."],
        ["Water Pump Relay (Ch 1)", "GPIO 5", "Wets the cooling foam with runtime and empty-tank dry-cycle protection."],
        ["Mist Maker Relay ×2 (Ch 2)", "GPIO 18", "Operates ultrasonic misting on duty cycle; pauses automatically in high humidity."],
        ["16×2 I2C LCD Display", "SDA 21 / SCL 22", "Displays live readings, alerts, Wi-Fi info, and the 4-digit access PIN."],
        ["Status LEDs (Green / Yellow / Red)", "GPIO 25 / 26 / 33", "Shows normal cooling, active pump/mist, and alert states physically."],
        ["Active Buzzer", "GPIO 19", "Sounds audible alerts during empty-tank lockout or critical faults."],
      ],
    },
    impact: {
      title: "Environmental Impact",
      subtitle: "Honest perspective on sustainability, energy use, and agricultural relevance in Nepal.",
      c1Title: "Natural Cooling Without Refrigerants",
      c1Body: "Conventional refrigerators rely on chemical refrigerants and compressor cycles. Evaporative cooling removes heat through water evaporation alone, avoiding refrigerant handling and leaks in the cooling mechanism.",
      c2Title: "Supporting Rural Agriculture",
      c2Body: "Simple, repairable cooling systems can help farmers reduce dependency on costly cold-chain infrastructure during warm, moderately dry weather—supporting local food preservation without expensive imports.",
      c3Title: "Low-Cost & Maintainable Design",
      c3Body: "By pairing widely available electronic components with a straightforward physical cooling body, the prototype prioritizes local repairability and practical learning for students and communities.",
      honestTitle: "Important Scientific Honesty About Electricity",
      honestBody: "CHISYAN's cooling mechanism is passive evaporation—not a mechanical compressor. However, the complete prototype is NOT strictly zero-electricity: its ESP32 microcontroller, DHT11 sensors, LCD display, water pump, and ultrasonic mist makers consume electrical power during operation. No unverified energy-saving percentages or carbon-reduction numbers are claimed without formal long-term testing.",
    },
    why: {
      title: "Why Chisyan?",
      subtitle: "A fair, scientifically accurate comparison between evaporative cooling and conventional refrigeration.",
      colAspect: "Aspect",
      colChisyan: "Chisyan (Evaporative)",
      colConv: "Conventional Refrigeration",
      rows: [
        ["Cooling Principle", "Water evaporation absorbing heat from the surroundings.", "Mechanical vapor-compression cycle using chemical refrigerants."],
        ["Electricity Needs", "Passive cooling core; low power needed for ESP32, sensors, pump, and mist makers.", "Continuous higher electricity demand to run compressor."],
        ["Temperature Range", "Moderate cooling below ambient air; cannot freeze items.", "Precise, deep cooling including freezing temperatures."],
        ["Humidity Dependence", "Works best in warm, drier air; less effective when outside humidity is very high.", "Works reliably regardless of outside humidity."],
        ["Operating Costs", "Low water and electronics power needs; no refrigerant refills.", "Higher ongoing electricity costs and specialized servicing."],
        ["Maintenance", "Refilling water, cleaning/replacing foam pads, checking sensor wiring.", "Sealed compressor circuit; requires trained technicians if damaged."],
        ["Best Fit", "Short-term fresh vegetable storage, dry/moderate seasons, educational pilots.", "Meat, dairy, vaccines, freezing, or very humid monsoon conditions."],
      ],
      limitTitle: "Key Limitations & Suitable Conditions",
      limitBody: "Evaporative cooling slows down significantly when ambient relative humidity approaches saturation (high humidity during monsoon season). That is why CHISYAN monitors outside humidity and pauses misting automatically—and why conventional refrigeration remains essential for freezing or temperature-critical medical goods.",
    },
    settings: {
      title: "Settings",
      subtitle: "Language, appearance, alert thresholds, and optional prototype controls.",
      prefsTitle: "Preferences",
      langLabel: "Language",
      langHint: "Applies immediately across all pages and persists after refresh.",
      themeLabel: "Theme",
      themeHint: "Choose warm light theme or deep charcoal-green dark theme.",
      light: "Light",
      dark: "Dark",
      pollLabel: "Refresh Interval",
      pollHint: "How often the website checks the server for fresh ESP32 readings.",
      everySec: "Every {s}s",
      thresholdsTitle: "Sensor Alert Thresholds",
      thresholdsSub: "Saved in the backend SQLite database. Adjust to fit your crop and local climate.",
      tempHigh: "Max Inside Temperature (°C)",
      humMin: "Min Inside Humidity (%)",
      humMax: "Max Inside Humidity (%)",
      moistLow: "Low Foam Moisture Alert (%)",
      mistCutoff: "Outside Humidity Mist Cutoff (%)",
      save: "Save Settings",
      resetDefaults: "Reset Defaults",
      savedMsg: "Settings saved to database.",
      saveErr: "Could not save settings. Check value bounds.",
      sessionTitle: "Session & Data",
      lockLabel: "Lock Dashboard",
      lockHint: "Require the 4-digit LCD PIN again to access the dashboard.",
      lockBtn: "Lock Session",
      clearSimLabel: "Simulated Test Data",
      clearSimHint: "Found {n} simulated reading(s) in the database. Remove them when switching to real ESP32 hardware.",
      clearSimBtn: "Clear Simulated Data",
      clearSimDone: "Simulated readings removed.",
      loadSampleLabel: "Sample Test Data",
      loadSampleHint: "Temporarily load 24 clearly labeled simulated readings to preview graphs without ESP32 hardware.",
      loadSampleBtn: "Load Sample Data",
      actuatorTitle: "Hardware Controls (Optional)",
      actuatorHint: "Commands are queued and delivered to the ESP32 on its next Wi-Fi check-in.",
      modeAuto: "Auto Mode",
      modeManual: "Manual Mode",
      wetFoam: "Wet Foam (10s)",
      demoMist: "Demo Mist (20s)",
      resetLockout: "Reset Tank Lockout",
      muteBuzzer: "Mute Buzzer",
      cmdQueued: "Command queued for ESP32.",
      cmdQueuedOffline: "Command queued (ESP32 currently offline).",
      lockoutBlocked: "Action blocked: empty water tank lockout is active.",
    },
    common: {
      unitTemp: "°C",
      unitPct: "%",
      loading: "Loading…",
      never: "Never",
      justNow: "Just now",
      agoSec: "{n}s ago",
      agoMin: "{n}m ago",
      agoHr: "{n}h ago",
    },
  },
  ne: {
    brand: {
      name: "चिस्यान",
      tagline: "स्मार्ट बाष्पीकरणीय चिस्यान प्रणाली",
    },
    nav: {
      groups: {
        main: "मुख्य",
        monitoring: "अनुगमन र विश्लेषण",
        discover: "चिस्यान बारे जान्नुहोस्",
        settings: "सेटिङ",
      },
      dashboard: "ड्यासबोर्ड",
      sensors: "सेन्सर विवरण",
      analytics: "ग्राफ र विश्लेषण",
      performance: "चिस्यान प्रदर्शन",
      alerts: "चेतावनी र सूचना",
      about: "चिस्यान को परिचय",
      howItWorks: "यसले कसरी काम गर्छ",
      impact: "वातावरणीय प्रभाव",
      why: "किन चिस्यान?",
      settings: "सेटिङ",
      collapse: "साइडबार सानो बनाउनुस्",
      expand: "साइडबार ठूलो बनाउनुस्",
      openMenu: "मेनु खोल्नुस्",
      closeMenu: "मेनु बन्द गर्नुस्",
    },
    status: {
      connected: "जोडिएको छ",
      connecting: "जोडिँदैछ",
      disconnected: "विच्छेद छ",
      error: "त्रुटि",
      live: "प्रत्यक्ष",
      lastKnown: "पछिल्लो मापन",
      noData: "डाटा छैन",
      normal: "सामान्य",
      warning: "चेतावनी",
      critical: "गम्भीर",
      fault: "सेन्सर समस्या",
      simulated: "परीक्षण डाटा",
      simShort: "परीक्षण",
      espToast: "ESP32 {s} · अपडेट {t}",
    },
    lock: {
      prompt: "चिस्यानको LCD स्क्रिनमा देखिएको ४-अंकको PIN हाल्नुहोस्।",
      hint: "४-अंकको PIN हाल्नुहोस्",
      checking: "PIN जाँच हुँदैछ…",
      clear: "मेटाउनुस्",
      wrong: "गलत PIN",
      wrongLeft: "गलत PIN · {n} प्रयास बाँकी",
      rateLimited: "धेरै प्रयास भयो। {s} से. पर्खनुहोस्।",
      offline: "चिस्यान सर्भरसँग सम्पर्क हुन सकेन।",
      defaultNote: "ESP32 को LCD PIN पर्खँदै — पूर्वनिर्धारित PIN प्रयोग हुँदैछ।",
      esp32Note: "ESP32 LCD स्क्रिनको सक्रिय PIN द्वारा सुरक्षित।",
    },
    dashboard: {
      heading: "वातावरण अनुगमन",
      temperature: "तापक्रम",
      humidity: "आर्द्रता",
      moisture: "चिसोपन",
      updatedAt: "पछिल्लो अपडेट: {t}",
      staleBanner: "ESP32 विच्छेद छ। {t} को पछिल्लो मापन देखाइएको छ।",
      noHardwareBanner: "अहिलेसम्म ESP32 बाट कुनै मापन आएको छैन। प्रत्यक्ष अनुगमनका लागि ESP32 जोड्नुहोस्।",
      simBanner: "परीक्षण (सिमुलेटेड) डाटा देखाइएको छ — यो प्रत्यक्ष ESP32 हार्डवेयर मापन होइन।",
      serverErrorBanner: "सर्भरसँग सम्पर्क हुन सकेन। फेरि प्रयास हुँदैछ…",
    },
    sensors: {
      title: "सेन्सर विवरण",
      subtitle: "प्रत्येक सेन्सरको हालको मापन, न्यूनतम/अधिकतम दायरा, र इतिहास ग्राफ।",
      backToDashboard: "← ड्यासबोर्डमा फर्कनुस्",
      tabTemp: "तापक्रम",
      tabHum: "आर्द्रता",
      tabMoist: "चिसोपन",
      current: "हालको मापन",
      unit: "एकाइ",
      status: "अवस्था",
      min: "न्यूनतम (२४ घण्टा)",
      max: "अधिकतम (२४ घण्टा)",
      lastUpdated: "पछिल्लो अपडेट",
      trendTitle: "रेकर्ड गरिएको इतिहास (पछिल्लो २४ घण्टा)",
      outsideRef: "बाहिरी सन्दर्भ सेन्सर",
      rawAdc: "कच्चा चिसोपन ADC (GPIO 32)",
      faultText: "सेन्सर विच्छेद छ वा अमान्य मापन दिइरहेको छ।",
      tempNormal: "तोकिएको तापक्रम सीमाभित्र छ।",
      tempHigh: "तोकिएको सीमा ({t} °C) भन्दा माथि छ।",
      humNormal: "तोकिएको आर्द्रता दायराभित्र छ।",
      humLow: "तोकिएको न्यूनतम ({t}%) भन्दा कम छ।",
      humHigh: "तोकिएको अधिकतम ({t}%) भन्दा माथि छ।",
      moistNormal: "बाहिरी फोमको चिसोपन सीमाभन्दा माथि छ।",
      moistLow: "तोकिएको चिसोपन सीमा ({t}%) भन्दा कम छ।",
    },
    analytics: {
      title: "ग्राफ र विश्लेषण",
      subtitle: "ESP32 बाट डाटाबेसमा सुरक्षित गरिएका वास्तविक ऐतिहासिक मापनहरू।",
      range1h: "पछिल्लो १ घण्टा",
      range6h: "पछिल्लो ६ घण्टा",
      range24h: "पछिल्लो २४ घण्टा",
      range7d: "पछिल्लो ७ दिन",
      combinedToggle: "संयुक्त ग्राफ",
      individualView: "छुट्टाछुट्टै ग्राफ",
      tempGraph: "तापक्रम (°C)",
      humGraph: "आर्द्रता (%)",
      moistGraph: "चिसोपन (%)",
      combinedGraph: "बहु-सेन्सर प्रवृत्ति",
      insideTemp: "भित्री तापक्रम (°C)",
      outsideTemp: "बाहिरी तापक्रम (°C)",
      insideHum: "भित्री आर्द्रता (%)",
      outsideHum: "बाहिरी आर्द्रता (%)",
      moisture: "फोम चिसोपन (%)",
      samples: "{n} रेकर्ड गरिएका मापन",
      emptyTitle: "यो समय अवधिमा कुनै रेकर्ड गरिएको डाटा छैन",
      emptyDesc: "ग्राफहरू केवल SQLite मा सुरक्षित वास्तविक ESP32 मापनबाट बन्छन्। नक्कली डाटा कहिल्यै देखाइँदैन।",
      loadSampleBtn: "नमूना परीक्षण डाटा लोड गर्नुस् (सिमुलेटेड)",
      loadSampleDone: "२४ वटा परीक्षण नमूना मापन लोड गरियो (स्पष्ट रूपमा चिन्हित)।",
      loadSampleErr: "नमूना परीक्षण डाटा लोड गर्न सकिएन।",
    },
    performance: {
      title: "चिस्यान प्रदर्शन",
      subtitle: "बाहिरी हावा र चिस्यान बाकसभित्रको मापन गरिएको तुलना।",
      measuredSection: "मापन गरिएका नतिजा",
      refTemp: "बाहिरी सन्दर्भ तापक्रम",
      insideTemp: "भित्री बाकस तापक्रम",
      tempDiff: "तापक्रम अन्तर (ΔT)",
      avgDiff: "औसत ΔT (२४ घण्टा)",
      trendTitle: "मापन गरिएको चिस्यान प्रवृत्ति (पछिल्लो २४ घण्टा)",
      noteCooler: "भित्री हावा बाहिरी सन्दर्भ सेन्सरभन्दा {d} °C चिसो मापन भएको छ।",
      noteWarmer: "भित्री हावा बाहिरी सन्दर्भ सेन्सरभन्दा {d} °C तातो मापन भएको छ।",
      noteEqual: "हाल भित्र र बाहिरको तापक्रम बराबर छ।",
      noteMissingBoth: "वास्तविक तापक्रम कमी प्रमाणित गर्न भित्री (GPIO 4) र बाहिरी (GPIO 16) दुवै सेन्सरको मान्य मापन आवश्यक हुन्छ।",
      noteSingleOnly: "हाल एउटा मात्र तापक्रम सेन्सरको मापन उपलब्ध छ। एउटै सेन्सरले चिस्यान कमी प्रमाणित गर्न सक्दैन।",
      theorySection: "मापन गरिएको डाटा र वैज्ञानिक सिद्धान्त",
      theoryBody: "पानी बाष्पीकरण हुँदा वरिपरिबाट ताप सोस्छ र हावाको तापक्रम घट्न सक्छ। वास्तविक चिस्यान बाहिरी आर्द्रता, हावा प्रवाह र फोमको चिसोपनमा निर्भर हुन्छ। माथिका सबै अङ्क वास्तविक सेन्सरबाट आएका हुन्।",
      noChartTitle: "तुलनात्मक तापक्रम मापन उपलब्ध छैन",
      noChartDesc: "दुवै DHT11 सेन्सरले मान्य डाटा पठाएपछि ΔT प्रवृत्ति यहाँ देखिनेछ।",
    },
    alerts: {
      title: "चेतावनी र सूचना",
      subtitle: "सेन्सर सीमा जाँच, हार्डवेयर जडान चेतावनी, र सुरक्षित गरिएका घटनाहरू।",
      activeTitle: "हालको अवस्था",
      historyTitle: "पछिल्ला रेकर्ड घटनाहरू",
      configureLink: "सीमा सेट गर्नुस् →",
      allNormalTitle: "सबै मापन तोकिएको सीमाभित्र सामान्य छन्",
      allNormalDesc: "ESP32 जोडिएको छ र मान्य डाटा पठाइरहेको छ।",
      noHistory: "अहिलेसम्म कुनै चेतावनी रेकर्ड भएको छैन।",
      codes: {
        ESP32_DISCONNECTED: {
          title: "ESP32 विच्छेद छ",
          desc: "अहिलेसम्म ESP32 हार्डवेयरबाट कुनै मापन प्राप्त भएको छैन।",
        },
        ESP32_STALE: {
          title: "ESP32 सम्पर्क टुट्यो",
          desc: "पछिल्लो मापन {v} सेकेन्ड पुरानो छ (सीमा {t} से.)। देखाइएका अङ्क प्रत्यक्ष होइनन्।",
        },
        TANK_EMPTY_LOCKOUT: {
          title: "पानी ट्याङ्की खाली लकआउट",
          desc: "सुरक्षाका लागि पम्प र मिस्ट बन्द गरिएको छ। पानी भरेर रिसेट गर्नुहोस्।",
        },
        INSIDE_SENSOR_FAULT: {
          title: "भित्री DHT11 सेन्सर समस्या",
          desc: "भित्री तापक्रम/आर्द्रता सेन्सर (GPIO 4) बाट अमान्य वा हराएको मापन।",
        },
        OUTSIDE_SENSOR_FAULT: {
          title: "बाहिरी DHT11 सेन्सर समस्या",
          desc: "बाहिरी सन्दर्भ सेन्सर (GPIO 16) बाट अमान्य वा हराएको मापन।",
        },
        TEMP_HIGH: {
          title: "तापक्रम सीमाभन्दा माथि",
          desc: "भित्री तापक्रम {v} °C तोकिएको सीमा ({t} °C) भन्दा माथि छ।",
        },
        HUMIDITY_HIGH: {
          title: "आर्द्रता अधिकतम सीमाभन्दा माथि",
          desc: "भित्री आर्द्रता {v}% तोकिएको अधिकतम ({t}%) भन्दा माथि छ।",
        },
        HUMIDITY_LOW: {
          title: "आर्द्रता न्यूनतम सीमाभन्दा कम",
          desc: "भित्री आर्द्रता {v}% तोकिएको न्यूनतम ({t}%) भन्दा कम छ।",
        },
        MOISTURE_LOW: {
          title: "फोमको चिसोपन कम भयो",
          desc: "चिसोपन मापन {v}% तोकिएको सीमा ({t}%) भन्दा कम छ।",
        },
        MIST_RH_PAUSED: {
          title: "बाहिरी आर्द्रता उच्च — मिस्ट रोकियो",
          desc: "बाहिरी आर्द्रता {v}% ले सीमा ({t}%) छोएकोले मिस्ट रोकिएको छ।",
        },
      },
    },
    about: {
      title: "चिस्यान को परिचय",
      subtitle: "नेपालको परम्परागत चिस्यान ज्ञान र आधुनिक वातावरण अनुगमन प्रविधिको संगम।",
      s1Title: "चिस्यान के हो?",
      s1Body: "चिस्यान एक स्मार्ट बाष्पीकरणीय चिस्यान प्रणाली हो जसले परम्परागत फ्रिजको सट्टा पानीको प्राकृतिक बाष्पीकरण प्रयोग गरी तरकारी र खाद्य वस्तु ताजा राख्न मद्दत गर्छ।",
      s2Title: "समाधान गर्ने समस्या",
      s2Body: "नेपालका धेरै कृषि क्षेत्रहरूमा भरपर्दो बिजुली र महँगा फ्रिज सधैं सम्भव हुँदैनन्, जसले गर्दा फसल भण्डारणका क्रममा तरकारी छिटै बिग्रने समस्या हुन्छ।",
      s3Title: "परम्परागत ज्ञान र आधुनिक सेन्सर",
      s3Body: "माटाको घैँटो र भिजेको कपडाबाट चिसो राख्ने नेपाली परम्परालाई आधार बनाएर चिस्यानमा ESP32 र सेन्सरहरू जोडिएका छन् ताकि वातावरणको अवस्था स्पष्ट रूपमा हेर्न सकियोस्।",
      s4Title: "सम्भावित प्रयोगहरू",
      s4Items: [
        "किसानहरूका लागि साना स्तरको तरकारी भण्डारण।",
        "सीमित चिस्यान सुविधा भएका ग्रामीण घर र संकलन केन्द्रहरू।",
        "विद्यार्थी र अनुसन्धानकर्ताहरूका लागि दिगो प्रविधिको व्यावहारिक प्रदर्शन।",
        "स्थानीय मौसममा बाष्पीकरणीय चिस्यानको परीक्षण र मूल्याङ्कन।",
      ],
    },
    howItWorks: {
      title: "यसले कसरी काम गर्छ",
      subtitle: "बाष्पीकरणीय चिस्यानको विज्ञान र चिस्यान प्रोटोटाइपका वास्तविक कम्पोनेन्टहरू।",
      diagramTitle: "बाष्पीकरणीय चिस्यान प्रक्रिया",
      warmAir: "तातो बाहिरी हावा",
      cooledChamber: "चिसो भित्री बाकस",
      vapor: "बाफ (ताप सोसियो)",
      wetFoam: "भिजेको बाहिरी फोम",
      steps: [
        { title: "सतहमा पानी", desc: "बन्द बाकस बाहिरको फोम तहलाई पानीले भिजाइन्छ।" },
        { title: "ताप सोस्ने प्रक्रिया", desc: "सुक्खा हावामा पानी बाष्पीकरण हुँदा फोम र बाकसको भित्ताबाट ताप सोस्छ।" },
        { title: "चिस्यान प्रभाव", desc: "उपयुक्त आर्द्रतामा ताप हट्दा बाकसभित्रको तापक्रम घट्न मद्दत हुन्छ।" },
        { title: "निरन्तर अनुगमन", desc: "ESP32 ले तापक्रम, आर्द्रता र चिसोपन पढेर पम्प र मिस्ट सुरक्षित रूपमा चलाउँछ।" },
      ],
      hwTitle: "प्रोटोटाइप हार्डवेयर कम्पोनेन्टहरू",
      hwSub: "चिस्यान हार्डवेयर स्पेसिफिकेसन अनुसारका वास्तविक ESP32 पिनहरू।",
      colComponent: "कम्पोनेन्ट",
      colPin: "ESP32 GPIO",
      colRole: "काम",
      components: [
        ["ESP32 माइक्रोकन्ट्रोलर", "मुख्य बोर्ड", "सेन्सर पढ्ने, सुरक्षा जाँच गर्ने, LCD PIN देखाउने र Wi-Fi बाट डाटा पठाउने।"],
        ["भित्री DHT11", "GPIO 4", "भित्री बाकसको तापक्रम (°C) र आर्द्रता (%) मापन गर्छ।"],
        ["बाहिरी DHT11", "GPIO 16", "बाहिरी तापक्रम र आर्द्रता मापन गरी ΔT तुलना र मिस्ट सीमा जाँच गर्छ।"],
        ["मोइस्चर सेन्सर (ADC1 + पल्स VCC)", "GPIO 32 / GPIO 27", "फोमको चिसोपन नाप्छ र खिया जोगाउन पल्स पावर प्रयोग गर्छ।"],
        ["पानी पम्प रिले (Ch 1)", "GPIO 5", "समय सीमा र खाली ट्याङ्की सुरक्षासहित फोम भिजाउँछ।"],
        ["मिस्ट मेकर रिले ×२ (Ch 2)", "GPIO 18", "उच्च आर्द्रतामा आफै रोकिने गरी मिस्ट चलाउँछ।"],
        ["16×2 I2C LCD स्क्रिन", "SDA 21 / SCL 22", "प्रत्यक्ष मापन, चेतावनी, Wi-Fi र ४-अंकको PIN देखाउँछ।"],
        ["अवस्था LED (हरियो / पहेँलो / रातो)", "GPIO 25 / 26 / 33", "सामान्य अवस्था, पम्प/मिस्ट चालु र चेतावनी देखाउँछ।"],
        ["एक्टिभ बजर", "GPIO 19", "खाली ट्याङ्की वा गम्भीर त्रुटिमा आवाज दिन्छ।"],
      ],
    },
    impact: {
      title: "वातावरणीय प्रभाव",
      subtitle: "दिगोपना, ऊर्जा प्रयोग र नेपालको कृषिमा यसको वास्तविक भूमिका।",
      c1Title: "रेफ्रिजेरेन्ट बिनाको प्राकृतिक चिस्यान",
      c1Body: "सामान्य फ्रिजमा रासायनिक रेफ्रिजेरेन्ट ग्यास प्रयोग हुन्छ। बाष्पीकरणीय चिस्यानले पानीको बाष्पीकरण मात्र प्रयोग गर्ने भएकाले यस्ता ग्यासको जोखिम हुँदैन।",
      c2Title: "ग्रामीण कृषिमा सहयोग",
      c2Body: "न्यानो र मध्यम सुक्खा मौसममा सरल र मर्मत गर्न सकिने चिस्यान प्रणालीले महँगो कोल्ड-स्टोरेजमा निर्भरता घटाउन मद्दत गर्न सक्छ।",
      c3Title: "कम लागत र स्थानीय मर्मत",
      c3Body: "सजिलै पाइने इलेक्ट्रोनिक कम्पोनेन्ट र सरल संरचनाले विद्यार्थी र समुदायका लागि मर्मत र सिकाइ सहज बनाउँछ।",
      honestTitle: "बिजुली प्रयोगबारे वैज्ञानिक इमान्दारी",
      honestBody: "चिस्यानको मुख्य चिसो पार्ने प्रक्रिया प्राकृतिक बाष्पीकरण हो। तर पूरै प्रणाली पूर्ण रूपमा शून्य-बिजुली होइन: यसको ESP32, सेन्सर, LCD, पम्प र मिस्ट मेकरले सञ्चालनका लागि थोरै बिजुली प्रयोग गर्छन्। दीर्घकालीन परीक्षण बिना कुनै काल्पनिक ऊर्जा बचत वा कार्बन कटौती अङ्क दाबी गरिएको छैन।",
    },
    why: {
      title: "किन चिस्यान?",
      subtitle: "बाष्पीकरणीय चिस्यान र परम्परागत फ्रिजबीचको निष्पक्ष वैज्ञानिक तुलना।",
      colAspect: "पक्ष",
      colChisyan: "चिस्यान (बाष्पीकरणीय)",
      colConv: "परम्परागत फ्रिज",
      rows: [
        ["चिस्यान सिद्धान्त", "पानीको बाष्पीकरणले वरिपरिबाट ताप सोस्छ।", "कम्प्रेसर र रासायनिक रेफ्रिजेरेन्ट चक्र।"],
        ["बिजुली आवश्यकता", "प्राकृतिक चिस्यान प्रक्रिया; ESP32, पम्प र मिस्टका लागि कम बिजुली।", "कम्प्रेसर चलाउन निरन्तर बढी बिजुली चाहिन्छ।"],
        ["तापक्रम दायरा", "बाहिरी हावाभन्दा मध्यम चिसो; जमाउन (फ्रीज) सक्दैन।", "सटीक र धेरै चिसो तापक्रम (फ्रीजिङ सहित)।"],
        ["आर्द्रताको प्रभाव", "तातो र सुक्खा हावामा राम्रो; उच्च आर्द्रतामा प्रभाव कम।", "बाहिरी आर्द्रताको असर हुँदैन।"],
        ["सञ्चालन खर्च", "पानी र कम बिजुली खर्च; रेफ्रिजेरेन्ट रिफिल चाहिँदैन।", "बढी बिजुली खर्च र प्राविधिक सेवा।"],
        ["मर्मत सम्भार", "पानी भर्ने, फोम सफा गर्ने र सेन्सर तार जाँच्ने।", "बन्द कम्प्रेसर प्रणाली; बिग्रिएमा दक्ष प्राविधिक आवश्यक।"],
        ["उपयुक्त प्रयोग", "तरकारीको अल्पकालीन भण्डारण, सुक्खा मौसम र शैक्षिक प्रयोग।", "मासु, दुग्ध पदार्थ, खोप र उच्च आर्द्रता मौसम।"],
      ],
      limitTitle: "मुख्य सीमा र उपयुक्त अवस्था",
      limitBody: "बाहिरी आर्द्रता धेरै हुँदा (जस्तै बर्खा मौसममा) बाष्पीकरणीय चिस्यानको प्रभावकारिता घट्छ। त्यसैले चिस्यानले बाहिरी आर्द्रता अनुगमन गरी मिस्ट आफै रोक्छ। जमाउन वा संवेदनशील औषधि राख्न परम्परागत फ्रिज नै आवश्यक हुन्छ।",
    },
    settings: {
      title: "सेटिङ",
      subtitle: "भाषा, थिम, चेतावनी सीमा, र ऐच्छिक हार्डवेयर नियन्त्रण।",
      prefsTitle: "प्राथमिकताहरू",
      langLabel: "भाषा",
      langHint: "सबै पृष्ठमा तुरुन्त लागू हुन्छ र रिफ्रेसपछि पनि सुरक्षित रहन्छ।",
      themeLabel: "थिम",
      themeHint: "उज्यालो वा गहिरो हरियो-चारकोल अँध्यारो थिम छान्नुहोस्।",
      light: "उज्यालो",
      dark: "अँध्यारो",
      pollLabel: "अपडेट समय",
      pollHint: "नयाँ ESP32 डाटाका लागि सर्भर कति छिटो जाँच्ने।",
      everySec: "हरेक {s} से.",
      thresholdsTitle: "सेन्सर चेतावनी सीमा",
      thresholdsSub: "SQLite डाटाबेसमा सुरक्षित हुन्छ। बाली र मौसम अनुसार मिलाउनुहोस्।",
      tempHigh: "अधिकतम भित्री तापक्रम (°C)",
      humMin: "न्यूनतम भित्री आर्द्रता (%)",
      humMax: "अधिकतम भित्री आर्द्रता (%)",
      moistLow: "न्यूनतम फोम चिसोपन (%)",
      mistCutoff: "बाहिरी आर्द्रता मिस्ट सीमा (%)",
      save: "सेटिङ सेभ गर्नुस्",
      resetDefaults: "पुरानै मान राख्नुस्",
      savedMsg: "सेटिङ डाटाबेसमा सुरक्षित भयो।",
      saveErr: "सेटिङ सेभ गर्न सकिएन। मान दायरा जाँच्नुहोस्।",
      sessionTitle: "सेसन र डाटा",
      lockLabel: "ड्यासबोर्ड लक गर्नुस्",
      lockHint: "फेरि प्रवेश गर्न ४-अंकको LCD PIN चाहिने बनाउनुहोस्।",
      lockBtn: "सेसन लक",
      clearSimLabel: "परीक्षण (सिमुलेटेड) डाटा",
      clearSimHint: "डाटाबेसमा {n} परीक्षण मापन फेला पर्‍यो। वास्तविक ESP32 जोडेपछि हटाउन सक्नुहुन्छ।",
      clearSimBtn: "परीक्षण डाटा हटाउनुस्",
      clearSimDone: "परीक्षण डाटा हटाइयो।",
      loadSampleLabel: "नमूना परीक्षण डाटा",
      loadSampleHint: "ESP32 हार्डवेयर बिना नै ग्राफ जाँच्न २४ वटा स्पष्ट चिन्हित परीक्षण मापन लोड गर्नुहोस्।",
      loadSampleBtn: "नमूना डाटा लोड गर्नुस्",
      actuatorTitle: "हार्डवेयर नियन्त्रण (ऐच्छिक)",
      actuatorHint: "कमान्डहरू लाइनमा राखिन्छन् र ESP32 जोडिनासाथ पठाइन्छन्।",
      modeAuto: "स्वचालित मोड",
      modeManual: "म्यानुअल मोड",
      wetFoam: "फोम भिजाउनुस् (१० से.)",
      demoMist: "डेमो मिस्ट (२० से.)",
      resetLockout: "ट्याङ्की लकआउट रिसेट",
      muteBuzzer: "बजर बन्द",
      cmdQueued: "कमान्ड ESP32 का लागि राखियो।",
      cmdQueuedOffline: "कमान्ड राखियो (ESP32 हाल विच्छेद छ)।",
      lockoutBlocked: "कारबाही रोकियो: पानी ट्याङ्की खाली लकआउट सक्रिय छ।",
    },
    common: {
      unitTemp: "°C",
      unitPct: "%",
      loading: "लोड हुँदैछ…",
      never: "कहिल्यै होइन",
      justNow: "भर्खरै",
      agoSec: "{n} से. अघि",
      agoMin: "{n} मि. अघि",
      agoHr: "{n} घ. अघि",
    },
  },
};

const LANG_KEY = "chisyan_lang";
let currentLang = readLang();

function readLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === "ne" ? "ne" : "en";
  } catch {
    return "en";
  }
}

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  currentLang = lang === "ne" ? "ne" : "en";
  document.documentElement.setAttribute("lang", currentLang);
  try {
    localStorage.setItem(LANG_KEY, currentLang);
  } catch {}
  return currentLang;
}

export function t(path, vars = {}) {
  const parts = path.split(".");
  let node = TRANSLATIONS[currentLang];
  for (const p of parts) {
    node = node && node[p] !== undefined ? node[p] : undefined;
  }
  if (node === undefined) {
    node = TRANSLATIONS.en;
    for (const p of parts) {
      node = node && node[p] !== undefined ? node[p] : undefined;
    }
  }
  if (typeof node !== "string") return node !== undefined ? node : path;
  let out = node;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

export function formatRelativeTime(timestampMs, nowMs = Date.now()) {
  if (!timestampMs) return t("common.never");
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 10) return t("common.justNow");
  if (diffSec < 60) return t("common.agoSec", { n: diffSec });
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return t("common.agoMin", { n: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return t("common.agoHr", { n: diffHr });
  return formatExactTime(timestampMs);
}

export function formatExactTime(timestampMs) {
  if (!timestampMs) return t("common.never");
  try {
    const locale = currentLang === "ne" ? "ne-NP" : "en-GB";
    return new Date(timestampMs).toLocaleString(locale, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return new Date(timestampMs).toISOString();
  }
}

export function formatAxisTime(timestampMs, range, spanMs = 0) {
  try {
    const d = new Date(timestampMs);
    const locale = currentLang === "ne" ? "ne-NP" : "en-GB";
    if (range === "7d") {
      return d.toLocaleDateString(locale, {
        month: "short",
        day: "numeric",
      });
    }
    const opts = { hour: "2-digit", minute: "2-digit" };
    if (range === "1h" && spanMs > 0 && spanMs < 5 * 60 * 1000) {
      opts.second = "2-digit";
    }
    return d.toLocaleTimeString(locale, opts);
  } catch {
    return "";
  }
}
