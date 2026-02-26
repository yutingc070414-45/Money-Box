#define BUTTON_PIN 2
#define RED_PIN 3
#define GREEN_PIN 4
#define BLUE_PIN 5
#define BUZZER_PIN 6

int count = 0;
bool lastButtonState = HIGH;

// === function declaration ===
void handleFeedback(int step);
void handleFreeFeedback();
void playSimpleBeep();
void showColor(int pin);
void playCoinSound(int times);

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(RED_PIN, OUTPUT);
  pinMode(GREEN_PIN, OUTPUT);
  pinMode(BLUE_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  ledcSetup(0, 1000, 8);              // ESP32 PWM channel 0, 8-bit resolution
  ledcAttachPin(BUZZER_PIN, 0);
}

void loop() {
  // --- Physical Button Logic (Challenge Mode) ---
  bool currentButtonState = digitalRead(BUTTON_PIN);
  if (lastButtonState == HIGH && currentButtonState == LOW) {
    count++;
    if (count <= 3) handleFeedback(count);
    if (count == 3) {
      Serial.println("🎉 Button round completed! Resetting...");
      delay(1000);
      count = 0;
    }
    delay(300);
  }
  lastButtonState = currentButtonState;

  // --- Web Serial Input Logic (Free Mode & Challenge Mode) ---
  if (Serial.available()) {
    String input = Serial.readStringUntil('\n');
    input.trim();
    Serial.println("📩 Received: " + input); // Debug

    // Challenge Mode
    if (input == "10") handleFeedback(1);
    else if (input == "20") handleFeedback(2);
    else if (input == "50") handleFeedback(3);

    // Free Mode: any digial number
    else if (input.length() > 0 && input.toInt() > 0) {
      handleFreeFeedback();  // blue + voice
      Serial.println("MONEY_SAVED:" + input); // Notify the web page to update the balance
    }
  }
}

// === Challenge Mode Feedback ===
void handleFeedback(int step) {
  showColor(GREEN_PIN); // green light on

  if (step == 1) {
    playCoinSound(1);
    Serial.println("MONEY_SAVED:10");
  } else if (step == 2) {
    playCoinSound(2);
    Serial.println("MONEY_SAVED:20");
  } else if (step == 3) {
    playCoinSound(3);
    Serial.println("MONEY_SAVED:50");
  }

  digitalWrite(GREEN_PIN, LOW); // light off
}

// === Free Mode Feedback ===
void handleFreeFeedback() {
  showColor(BLUE_PIN);      // blue light on
  playSimpleBeep();         // voice
  delay(300);
  digitalWrite(BLUE_PIN, LOW); // blue light off
}

// === 音效函数 ===
void playSimpleBeep() {
  ledcWriteTone(0, 1000);   // 
  ledcWrite(0, 128);        // volum 50%
  delay(200);
  ledcWrite(0, 0);          // stop
}

void playCoinSound(int times) {
  for (int i = 0; i < times; i++) {
    ledcWriteTone(0, 1200);   // Coin beep pitch
    ledcWrite(0, 128);        // 50% volume
    delay(150);               // Beep duration
    ledcWrite(0, 0);          // Stop
    delay(150);               // Gap
  }
}

// === light control ===
void showColor(int pin) {
  digitalWrite(RED_PIN, LOW);
  digitalWrite(GREEN_PIN, LOW);
  digitalWrite(BLUE_PIN, LOW);
  digitalWrite(pin, HIGH);
}