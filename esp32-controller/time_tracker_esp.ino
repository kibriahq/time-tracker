// Time Tracker: 3 buttons + 3 LEDs
// Works on ESP32 and ESP8266. Requires the "ArduinoJson" library (v7).

#include <Arduino.h>
#include <ArduinoJson.h>
#include <WiFiClientSecure.h>

#if defined(ESP8266)
  #include <ESP8266WiFi.h>
  #include <ESP8266HTTPClient.h>
#else
  #include <WiFi.h>
  #include <HTTPClient.h>
#endif

// ---------- Config ----------
const char* WIFI_SSID     = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const String BASE_URL     = "https://time-trackerx.vercel.app";

const unsigned long SYNC_INTERVAL_MS = 3UL * 60UL * 1000UL;  // 3 minutes
const unsigned long DEBOUNCE_MS      = 50;
const unsigned long BLINK_MS         = 500;
const unsigned long WIFI_RETRY_MS    = 15000;

// ---------- Pins ----------
#if defined(ESP8266)
const uint8_t LED_PINS[3]    = {D5, D6, D0};  // green, yellow, red
const uint8_t BUTTON_PINS[3] = {D1, D2, D7};  // productive, personal, waste
#else
const uint8_t LED_PINS[3]    = {25, 26, 27};  // green, yellow, red
const uint8_t BUTTON_PINS[3] = {32, 33, 14};  // productive, personal, waste
#endif

const int RED_LED = 2;  // index of the red LED

const char* TYPES[3] = {"productive", "personal", "waste"};

// ---------- State ----------
bool lastReading[3]           = {HIGH, HIGH, HIGH};
bool stableState[3]           = {HIGH, HIGH, HIGH};
unsigned long lastChange[3]   = {0, 0, 0};
unsigned long lastSync        = 0;
unsigned long lastWiFiAttempt = 0;
int currentLed                = -1;     // LED of the active event, -1 if unknown
bool wasConnected             = false;

// Turn on only the LED at the given index, -1 turns all off
void showLed(int index) {
  currentLed = index;
  for (int i = 0; i < 3; i++) {
    digitalWrite(LED_PINS[i], i == index ? HIGH : LOW);
  }
}

int typeToIndex(const char* type) {
  if (type == nullptr) return -1;
  for (int i = 0; i < 3; i++) {
    if (strcmp(type, TYPES[i]) == 0) return i;
  }
  return -1;
}

bool isConnected() {
  return WiFi.status() == WL_CONNECTED;
}

// Starts a connection attempt without waiting for it
void startWiFi() {
  Serial.println("Connecting to WiFi...");
  WiFi.disconnect();
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  lastWiFiAttempt = millis();
}

// Blink only the red LED, keeps currentLed unchanged
void blinkRed() {
  bool on = (millis() / BLINK_MS) % 2 == 0;
  for (int i = 0; i < 3; i++) {
    digitalWrite(LED_PINS[i], i == RED_LED && on ? HIGH : LOW);
  }
}

// Sends a request, returns the HTTP status code (negative on failure)
int sendRequest(const String& path, const String& body, String& response) {
  if (!isConnected()) return -1;

  WiFiClientSecure client;
  client.setInsecure();  // skips certificate check, fine for a personal project

  HTTPClient http;
  if (!http.begin(client, BASE_URL + path)) return -1;
  http.setTimeout(15000);

  int code;
  if (body.length() > 0) {
    http.addHeader("Content-Type", "application/json");
    code = http.POST(body);
  } else {
    code = http.GET();
  }

  if (code > 0) response = http.getString();
  http.end();

  Serial.printf("%s -> %d\n", path.c_str(), code);
  Serial.println(response);
  return code;
}

void createEvent(int index) {
  int previousLed = currentLed;
  showLed(index);  // change immediately, before the request

  JsonDocument doc;
  doc["type"] = TYPES[index];
  String body;
  serializeJson(doc, body);

  String response;
  int code = sendRequest("/api/events", body, response);

  if (code >= 200 && code < 300) {
    lastSync = millis();
  } else {
    showLed(previousLed);  // request failed, roll back
  }
}

void syncActiveEvent() {
  String response;
  int code = sendRequest("/api/events/active", "", response);
  lastSync = millis();

  if (code == 404) {  // no active event
    showLed(-1);
    return;
  }
  if (code != 200) return;  // keep current LED on network/server errors

  JsonDocument doc;
  if (deserializeJson(doc, response)) return;  // invalid JSON

  // No active event if the body is null or the event has already ended
  if (!doc["ended_at"].isNull()) {
    showLed(-1);
    return;
  }
  showLed(typeToIndex(doc["type"]));
}

void setup() {
  Serial.begin(115200);

  for (int i = 0; i < 3; i++) {
    pinMode(LED_PINS[i], OUTPUT);
    pinMode(BUTTON_PINS[i], INPUT_PULLUP);  // button connects pin to GND
  }
  showLed(-1);

  WiFi.mode(WIFI_STA);
  startWiFi();  // loop() blinks red until connected
}

void loop() {
  // While offline: blink red, retry, and ignore buttons
  if (!isConnected()) {
    wasConnected = false;
    blinkRed();
    if (millis() - lastWiFiAttempt >= WIFI_RETRY_MS) startWiFi();
    delay(10);
    return;
  }

  // Just connected or reconnected: stop blinking and sync
  if (!wasConnected) {
    wasConnected = true;
    Serial.println("WiFi connected");
    showLed(currentLed);
    syncActiveEvent();
  }

  for (int i = 0; i < 3; i++) {
    bool reading = digitalRead(BUTTON_PINS[i]);

    if (reading != lastReading[i]) {
      lastReading[i] = reading;
      lastChange[i] = millis();
    }

    if (millis() - lastChange[i] >= DEBOUNCE_MS && reading != stableState[i]) {
      stableState[i] = reading;
      if (reading == LOW) createEvent(i);  // act once per press
    }
  }

  if (millis() - lastSync >= SYNC_INTERVAL_MS) {
    syncActiveEvent();
  }
  delay(10);
}