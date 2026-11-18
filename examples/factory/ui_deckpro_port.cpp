
#include "Arduino.h"
#include "ui_deckpro_port.h"
#include "factory.h"
#include "utilities.h"

#include "FS.h"
#include "SD.h"
#include "SPI.h"
#include <TinyGPS++.h>
#include "peripheral.h"
#include "WiFi.h"
#include <ctype.h>
#include <math.h>
#include <string.h>
#include <freertos/FreeRTOS.h>
#include <freertos/task.h>
#include <TouchDrvCSTXXX.hpp>


// extern 
// extern TouchDrvCSTXXX touch;


volatile int default_language = DEFAULT_LANGUAGE_EN;
volatile bool default_keypad_light = false;
volatile bool default_display_light = false;
volatile bool default_motor_status = true;
volatile bool default_gps_status = true;
volatile bool default_lora_status = true;
volatile bool default_gyro_status = true;
volatile bool default_a7682_status = true;
// ----

void ui_disp_full_refr(void)
{
    disp_full_refr();
}

void ui_disp_partial_refr_for(uint32_t duration_ms)
{
    disp_partial_refr_for(duration_ms);
}
//************************************[ screen 0 ]****************************************** menu

void ui_xl9555_power_on(uint8_t io)      { xl9555_io.digitalWrite(io, HIGH); }
void ui_xl9555_power_off(uint8_t io)     { xl9555_io.digitalWrite(io, LOW); }
void ui_xl9555_amplifier(bool en)           { xl9555_io.digitalWrite(BOARD_XL9555_06_AMPLIFIER, en); }
void ui_xl9555_lora_antenna_sel(bool ante)  { xl9555_io.digitalWrite(BOARD_XL9555_04_LORA_SEL, ante); }
void ui_xl9555_audio_sel(bool sel)          { xl9555_io.digitalWrite(BOARD_XL9555_12_AUDIO_SEL, sel); }

//************************************[ screen 1 ]****************************************** lora

static float lora_default_freq = 850.0;
static int lora_default_band = 125;
static int lora_default_power = 22;
static bool lora_default_ante_dir = HIGH;

bool ui_lora_get_ante_dir(void) {return lora_default_ante_dir; }
void ui_lora_set_ante_dir(bool dir) {lora_default_ante_dir = dir; }
float ui_lora_get_freq(void) { return lora_default_freq; }
void ui_lora_set_freq(float freq) { lora_default_freq = freq; }
int ui_lora_get_bandwidth(void) { return lora_default_band; }
void ui_lora_set_bandwidth(float bd) { lora_default_band = bd; }
int ui_lora_get_power(void) { return lora_default_power; }
void ui_lora_set_power(float po) { lora_default_power = po; }

void ui_lora_param_set(void)
{
    if (!lora_is_available()) {
        return;
    }

// LOW --- external antenna 
// HIGH --- internal antenna (default)
    if(lora_default_ante_dir == 0) {
        ui_xl9555_lora_antenna_sel(LOW);
    } else {
        ui_xl9555_lora_antenna_sel(HIGH);
    }
    
    lora_param_set();
}

int ui_lora_get_mode(void)
{
    return lora_get_mode();
}
void ui_lora_set_mode(int mode)
{
    lora_set_mode(mode);
}
void ui_lora_send(const char *str)
{
    lora_transmit(str);
}
void ui_lora_recv_loop(void)
{
    lora_receive_loop();
}
bool ui_lora_get_recv(const char **str, int *rssi)
{
    return lora_get_recv(str, rssi);
}
void ui_lora_set_recv_flag(void)
{
    lora_set_recv_flag();
}
//************************************[ screen 2 ]****************************************** setting
#if 1
// set function
// DEFAULT_LANGUAGE_CN、DEFAULT_LANGUAGE_EN
void ui_setting_set_language(int language)
{
    default_language = language;
}
void ui_setting_set_keypad_light(bool on)
{
    analogWrite(BOARD_KEYBOARD_LED, on*255);
    default_keypad_light = on;
}
void ui_setting_set_display_light(bool on)
{
    analogWrite(BOARD_EPD_BL, on*255);
    default_display_light = on;
}

static void set_power_pin(uint8_t pin, bool high)
{
    xl9555_io.pinMode(pin, OUTPUT);
    xl9555_io.digitalWrite(pin, high ? HIGH : LOW);
}

void ui_setting_set_motor_status(bool on)
{
    set_power_pin(BOARD_XL9555_05_MOTOR_EN, on);
    default_motor_status = on;
}
void ui_setting_set_gps_status(bool on)
{
    // enable GPS module power
    set_power_pin(BOARD_XL9555_02_GPS_EN, on);
    default_gps_status = on;
}
void ui_setting_set_lora_status(bool on)
{
    // enable LORA module power
    set_power_pin(BOARD_XL9555_01_LORA_EN, on);
    default_lora_status = on;
}
void ui_setting_set_gyro_status(bool on)
{
    // enable gyroscope module power
    set_power_pin(BOARD_XL9555_03_1V8_EN, on);
    default_gyro_status = on;
}

void ui_setting_set_a7682_status(bool on)
{
    // enable 7682 module power
    set_power_pin(BOARD_XL9555_00_6609_EN, on);
    set_power_pin(BOARD_XL9555_10_PWRKEY_EN, on);
    default_a7682_status = on;
}

bool ui_setting_get_keypad_light(void)
{
    return default_keypad_light;
}
bool ui_setting_get_display_light(void)
{
    return default_display_light;
}
bool ui_setting_get_motor_status(void)
{
    return default_motor_status;
}
bool ui_setting_get_gps_status(void)
{
    return default_gps_status;
}
bool ui_setting_get_lora_status(void)
{
    return default_lora_status;
}
bool ui_setting_get_gyro_status(void)
{
    return default_gyro_status;
}
bool ui_setting_get_a7682_status(void)
{
    return default_a7682_status;
}

// About System
const char *ui_setting_get_sf_ver(void)
{
    return UI_T_DECK_PRO_VERSION;
}
const char *ui_setting_get_hd_ver(void)
{
    return BOARD_T_DECK_PRO_VERSION;
}

void ui_setting_get_sd_capacity(uint64_t *total, uint64_t *used)
{
    if(ui_test_sd_card())
    {
        if(total)
            *total = SD.totalBytes() / (1024 * 1024);
        if(used)
            *used = SD.usedBytes() / (1024 * 1024);

        printf("total=%lluMB, used=%lluMB\n", *total, *used);

        uint64_t cardSize = SD.cardSize() / (1024 * 1024);
        Serial.printf("SD Card Size: %lluMB\n", cardSize);

        uint64_t totalSize = SD.totalBytes() / (1024 * 1024);
        Serial.printf("SD Card Total: %lluMB\n", totalSize);

        uint64_t usedSize = SD.usedBytes() / (1024 * 1024);
        Serial.printf("SD Card Used: %lluMB\n", usedSize);
    }
}

#endif
//************************************[ screen 3 ]****************************************** GPS
void ui_gps_task_suspend(void)
{
    gps_task_suspend();
}
void ui_gps_task_resume(void)
{
    gps_task_resume();
}
void ui_gps_get_coord(double *lat, double *lng)
{
    gps_get_coord(lat, lng);
}
void ui_gps_get_data(uint16_t *year, uint8_t *month, uint8_t *day)
{
    gps_get_data(year, month, day);
}
void ui_gps_get_time(uint8_t *hour, uint8_t *minute, uint8_t *second)
{
    gps_get_time(hour, minute, second);
}

void ui_gps_get_satellites(uint32_t *vsat)
{
    gps_get_satellites(vsat);
}
void ui_gps_get_speed(double *speed)
{
    gps_get_speed(speed);
}
//************************************[ screen 4 ]****************************************** Wifi Scan
int is_chinese_utf8(const char *str) {
    unsigned char c = (unsigned char)str[0];
    return (c >= 0xE0 && c <= 0xEF);  // 检查第一个字节是否在 UTF-8 的中文字符范围内
}

void ui_wifi_get_scan_info(ui_wifi_scan_info_t *list, int list_len)
{
    if(list == NULL || list_len <= 0)
        return;

    int n = WiFi.scanNetworks();
    if(n <= 0) {
        memset(list, 0, (sizeof(*list) * list_len));
        return;
    }

    memset(list, 0, (sizeof(*list) * list_len));
    int out = 0;
    for(int i = 0; i < n && out < list_len; i++)
    {
        String ssid = WiFi.SSID(i);
        if(ssid.length() == 0)
            continue;

        const char *str = ssid.c_str();
        if(is_chinese_utf8(str))
            continue;

        strncpy(list[out].name, str, sizeof(list[out].name) - 1);
        list[out].name[sizeof(list[out].name) - 1] = '\0';
        list[out].rssi = WiFi.RSSI(i);
        out++;
    }
}

bool ui_wifi_connect(const char *ssid, const char *password)
{
    if (ssid == NULL || password == NULL || ssid[0] == '\0') {
        return false;
    }
    WiFi.mode(WIFI_STA);
    WiFi.disconnect(false, false);
    delay(50);
    WiFi.begin(ssid, password);
    return true;
}

wl_status_t ui_wifi_get_status(void)
{
    return WiFi.status();
}

void ui_wifi_disconnect(void)
{
    WiFi.disconnect();
}
//************************************[ screen 5 ]****************************************** Test
bool ui_test_get(int peri_id)
{
    return peri_init_st[peri_id];
}
bool ui_test_sd_card(void) 
{
    return peri_init_st[E_PERI_SD];
}
bool ui_test_a7682e(void) 
{
    return peri_init_st[E_PERI_A7682E];
}
bool ui_test_pcm5102a(void)
{
    return peri_init_st[E_PERI_ES8311];
}

//************************************[ screen 6 ]****************************************** Battery
#if 1

// BQ25896
bool ui_battery_25896_is_vbus_in(void) { return PPM.isVbusIn(); }
bool ui_batt_25896_is_chg(void)
{
    if(PPM.isCharging() == false) {
        return false;
    } else {
        return true;
    }
}
float ui_batt_25896_get_vbus(void)           { return (PPM.getVbusVoltage() *1.0 / 1000.0 ); }
float ui_batt_25896_get_vsys(void)           { return (PPM.getSystemVoltage() * 1.0 / 1000.0); }
float ui_batt_25896_get_vbat(void)           { return (PPM.getBattVoltage() * 1.0 / 1000.0); }
float ui_batt_25896_get_volt_targ(void)      { return (PPM.getChargeTargetVoltage() * 1.0 / 1000.0); }
float ui_batt_25896_get_chg_curr(void)       { return (PPM.getChargeCurrent()); }
float ui_batt_25896_get_pre_curr(void)       { return (PPM.getPrechargeCurr()); }
const char * ui_batt_25896_get_chg_st(void)  { return PPM.getChargeStatusString(); }
const char * ui_batt_25896_get_vbus_st(void) { return PPM.getBusStatusString(); }
const char * ui_batt_25896_get_ntc_st(void)  { return PPM.getNTCStatusString(); }

/* 27220 */
bool ui_battery_27220_is_valid(void)            { return peri_init_st[E_PERI_BQ27220]; }
bool ui_battery_27220_get_input(void)           { return bq27220.getIsCharging();}
bool ui_battery_27220_get_charge_finish(void)   { return bq27220.getCharingFinish();}
uint16_t ui_battery_27220_get_status(void) 
{
    BQ27220BatteryStatus batt;
    bq27220.getBatteryStatus(&batt);
    return batt.full;
}
uint16_t ui_battery_27220_get_voltage(void)         { return bq27220.getVoltage(); }
int16_t ui_battery_27220_get_current(void)          { return bq27220.getCurrent(); }
uint16_t ui_battery_27220_get_temperature(void)     { return bq27220.getTemperature(); }
uint16_t ui_battery_27220_get_full_capacity(void)   { return bq27220.getFullChargeCapacity(); }
uint16_t ui_battery_27220_get_design_capacity(void) { return bq27220.getDesignCapacity(); }
uint16_t ui_battery_27220_get_remain_capacity(void) { return bq27220.getRemainingCapacity(); }
uint16_t ui_battery_27220_get_percent(void)         { return bq27220.getStateOfCharge(); }
uint16_t ui_battery_27220_get_health(void)          { return bq27220.getStateOfHealth(); }
const char * ui_battert_27220_get_percent_level(void)
{
    int percent = bq27220.getStateOfCharge();
    const char * str = NULL;
    if(percent < 20)      str =  LV_SYMBOL_BATTERY_EMPTY;
    else if(percent < 40) str =  LV_SYMBOL_BATTERY_1;
    else if(percent < 65) str =  LV_SYMBOL_BATTERY_2;
    else if(percent < 90) str =  LV_SYMBOL_BATTERY_3;
    else                  str =  LV_SYMBOL_BATTERY_FULL;
    return str;
}
#endif
//************************************[ screen 7 ]****************************************** Input
int ui_input_get_touch_coord(int *x, int *y)
{
    int16_t last_x = 0;
    int16_t last_y = 0;
    // int ret = touch.getPoint(&last_x, &last_y);
    int ret = hyn_touch_get_point(&last_x, &last_y, 1);
    *x = last_x;
    *y = last_y;
    return ret;
}

int ui_input_get_keypad_val(char *v)
{
    return keypad_get_val(v);
}

int ui_input_get_keypad_event(char *v, int *state)
{
    return keypad_get_event(v, state);
}

void ui_input_set_keypad_flag(void)
{
    keypad_set_flag();
}

int ui_other_get_gyro(float *gyro_x, float *gyro_y, float *gyro_z)
{
    // if(gyro_x != NULL) *gyro_x = lv_rand(0, LCD_VER_SIZE);
    // if(gyro_y != NULL) *gyro_y = lv_rand(0, LCD_VER_SIZE);
    // if(gyro_z != NULL) *gyro_z = lv_rand(0, LCD_VER_SIZE);

    if((gyro_x != NULL) && (gyro_x != NULL) && (gyro_x != NULL))
    {
        BHI260AP_get_val(2, gyro_x, gyro_y, gyro_z);
    }
    else
    {
        Serial.printf("[%d] %s : Argument cannot be empty", __LINE__, __FILE__);
    }
    return 1;
}

//************************************[ screen 8 ]****************************************** Phone
bool ui_phone_dial(const char *number)
{
    return phone_runtime_dial(number);
}

bool ui_phone_answer(void)
{
    return phone_runtime_answer();
}

bool ui_phone_hang_up(void)
{
    return phone_runtime_hang_up();
}

bool ui_phone_play_test_digits(void)
{
    return phone_runtime_play_test_digits();
}


bool ui_phone_status(void)
{
    phone_runtime_status();
    return true;
}

bool ui_phone_get_snapshot(ui_phone_snapshot_t *snapshot)
{
    return phone_runtime_get_snapshot(snapshot);
}

void ui_phone_set_debug_passthrough(bool enabled)
{
    phone_runtime_set_debug_passthrough(enabled);
}

//************************************[ screen 9 ]****************************************** Input

void ui_shutdown_on(void)
{
    // If the system powers off rails via SY6970, the touch controller can end up in an
    // undefined state. Put it into suspend and assert reset before shutdown.
    extern ExtensionIOXL9555 xl9555_io;
    hyn_sleep();
    xl9555_io.pinMode(BOARD_XL9555_07_TOUCH_RST, OUTPUT);
    xl9555_io.digitalWrite(BOARD_XL9555_07_TOUCH_RST, LOW);
    delay(20);

    PPM.shutdown();
    Serial.println("Shutdown .....");
}

//************************************[ screen 10 ]****************************************** PCM5102

enum {
    AUDIO_TEST_MODE_NONE = 0,
    AUDIO_TEST_MODE_MIC,
    AUDIO_TEST_MODE_SPEAKER,
};

static const uint32_t AUDIO_TEST_SAMPLE_RATE = 16000;
static const size_t AUDIO_TEST_SAMPLE_COUNT = 256;
static const float AUDIO_TEST_TWO_PI = 6.28318530718f;
static const int AUDIO_TEST_SPEAKER_AMPLITUDE = 10000;
static const uint32_t AUDIO_TEST_TONE_TIME_MS = 700;
static const uint16_t audio_test_tones[] = {500, 1000, 2000, 4000};

static volatile int audio_test_mode = AUDIO_TEST_MODE_NONE;
static volatile bool audio_test_stream_open = false;
static int16_t audio_test_buffer[AUDIO_TEST_SAMPLE_COUNT];
static float audio_test_speaker_phase = 0.0f;
static volatile uint8_t audio_test_speaker_tone = 0;
static uint32_t audio_test_speaker_next_tone_ms = 0;
static float audio_test_mic_level_filtered = 0.0f;
static TaskHandle_t audio_test_speaker_task_handle = NULL;
static volatile bool audio_test_speaker_stop_requested = false;
static volatile bool audio_test_speaker_write_failed = false;

static bool audio_test_open_stream(void)
{
    if (!peri_init_st[E_PERI_ES8311]) {
        return false;
    }

    ui_audio_test_stop();
    ui_xl9555_audio_sel(LOW);

    if (codec.open(16, 1, AUDIO_TEST_SAMPLE_RATE) != 0) {
        return false;
    }

    audio_test_stream_open = true;
    return true;
}

static void audio_test_speaker_task_fn(void *param)
{
    (void)param;

    while(!audio_test_speaker_stop_requested &&
          audio_test_mode == AUDIO_TEST_MODE_SPEAKER &&
          audio_test_stream_open) {
        const float phase_step = AUDIO_TEST_TWO_PI * (float)audio_test_tones[audio_test_speaker_tone] /
                                 (float)AUDIO_TEST_SAMPLE_RATE;
        for(size_t i = 0; i < AUDIO_TEST_SAMPLE_COUNT; ++i) {
            audio_test_buffer[i] = (int16_t)(AUDIO_TEST_SPEAKER_AMPLITUDE * sinf(audio_test_speaker_phase));
            audio_test_speaker_phase += phase_step;
            if(audio_test_speaker_phase >= AUDIO_TEST_TWO_PI) {
                audio_test_speaker_phase -= AUDIO_TEST_TWO_PI;
            }
        }

        if(codec.write((uint8_t *)audio_test_buffer, sizeof(audio_test_buffer)) != 0) {
            if(!audio_test_speaker_stop_requested) {
                audio_test_speaker_write_failed = true;
            }
            break;
        }

        if((int32_t)(millis() - audio_test_speaker_next_tone_ms) >= 0) {
            audio_test_speaker_tone = (uint8_t)((audio_test_speaker_tone + 1) %
                                                (sizeof(audio_test_tones) / sizeof(audio_test_tones[0])));
            audio_test_speaker_next_tone_ms = millis() + AUDIO_TEST_TONE_TIME_MS;
        }
    }

    audio_test_speaker_task_handle = NULL;
    vTaskDelete(NULL);
}

void ui_audio_test_stop(void)
{
    audio_test_speaker_stop_requested = true;
    while(audio_test_speaker_task_handle != NULL) {
        delay(1);
    }

    if (audio_test_stream_open) {
        if (audio_test_mode == AUDIO_TEST_MODE_SPEAKER) {
            memset(audio_test_buffer, 0, sizeof(audio_test_buffer));
            codec.write((uint8_t *)audio_test_buffer, sizeof(audio_test_buffer));
        }
        codec.close();
        audio_test_stream_open = false;
    }

    audio_test_mode = AUDIO_TEST_MODE_NONE;
    audio_test_speaker_phase = 0.0f;
    audio_test_speaker_tone = 0;
    audio_test_speaker_next_tone_ms = 0;
    audio_test_mic_level_filtered = 0.0f;
    audio_test_speaker_write_failed = false;
    audio_test_speaker_stop_requested = false;
    ui_xl9555_audio_sel(LOW);
    ui_xl9555_amplifier(false);
}

bool ui_audio_test_mic_start(void)
{
    if (!audio_test_open_stream()) {
        return false;
    }

    codec.setGain(24.0f);
    ui_xl9555_amplifier(false);
    audio_test_mode = AUDIO_TEST_MODE_MIC;
    return true;
}

bool ui_audio_test_mic_read(int *level_percent, int *level_db)
{
    if (level_percent == NULL || level_db == NULL ||
        audio_test_mode != AUDIO_TEST_MODE_MIC || !audio_test_stream_open) {
        return false;
    }

    if (codec.read((uint8_t *)audio_test_buffer, sizeof(audio_test_buffer)) != 0) {
        *level_percent = 0;
        *level_db = -90;
        return false;
    }

    int64_t sum = 0;
    for (size_t i = 0; i < AUDIO_TEST_SAMPLE_COUNT; ++i) {
        sum += audio_test_buffer[i];
    }
    const float mean = (float)sum / (float)AUDIO_TEST_SAMPLE_COUNT;

    float square_sum = 0.0f;
    for (size_t i = 0; i < AUDIO_TEST_SAMPLE_COUNT; ++i) {
        const float sample = (float)audio_test_buffer[i] - mean;
        square_sum += sample * sample;
    }

    const float rms = sqrtf(square_sum / (float)AUDIO_TEST_SAMPLE_COUNT);
    float db = rms > 1.0f ? 20.0f * log10f(rms / 32768.0f) : -90.0f;
    if (db < -90.0f) db = -90.0f;
    if (db > 0.0f) db = 0.0f;

    const float raw_percent = ((db + 60.0f) * 100.0f) / 60.0f;
    audio_test_mic_level_filtered = audio_test_mic_level_filtered * 0.65f + raw_percent * 0.35f;
    int percent = (int)(audio_test_mic_level_filtered + 0.5f);
    if (percent < 0) percent = 0;
    if (percent > 100) percent = 100;

    *level_percent = percent;
    *level_db = (int)(db - 0.5f);
    return true;
}

bool ui_audio_test_speaker_start(void)
{
    if (!audio_test_open_stream()) {
        return false;
    }

    codec.setMute(false);
    audio_test_mode = AUDIO_TEST_MODE_SPEAKER;
    audio_test_speaker_phase = 0.0f;
    audio_test_speaker_tone = 0;
    audio_test_speaker_next_tone_ms = millis() + AUDIO_TEST_TONE_TIME_MS;
    audio_test_speaker_stop_requested = false;
    audio_test_speaker_write_failed = false;
    ui_xl9555_amplifier(true);

    if (xTaskCreate(audio_test_speaker_task_fn, "audio_tone", 4096, NULL, 1,
                    &audio_test_speaker_task_handle) != pdPASS) {
        ui_audio_test_stop();
        return false;
    }

    return true;
}

bool ui_audio_test_speaker_update(void)
{
    if (audio_test_mode != AUDIO_TEST_MODE_SPEAKER || !audio_test_stream_open) {
        return false;
    }

    if (audio_test_speaker_write_failed) {
        ui_audio_test_stop();
        return false;
    }
    return true;
}

int ui_audio_test_speaker_frequency(void)
{
    return audio_test_tones[audio_test_speaker_tone];
}

#include "wav_hex.h"
bool ui_pcm5102_cb(const char *at_cmd)
{
    codec.playWAV((uint8_t*)wav_hex, wav_hex_len);
    return true;
}

void ui_pcm5102_stop(void)
{
    ui_audio_test_stop();
}

// optional
void audio_info(const char *info){
    Serial.print("info        "); Serial.println(info);
}
// void audio_id3data(const char *info){  //id3 metadata
//     Serial.print("id3data     ");Serial.println(info);
// }
// void audio_eof_mp3(const char *info){  //end of file
//     Serial.print("eof_mp3     ");Serial.println(info);
// }
// void audio_showstation(const char *info){
//     Serial.print("station     ");Serial.println(info);
// }
// void audio_showstreamtitle(const char *info){
//     Serial.print("streamtitle ");Serial.println(info);
// }
// void audio_bitrate(const char *info){
//     Serial.print("bitrate     ");Serial.println(info);
// }
// void audio_commercial(const char *info){  //duration in sec
//     Serial.print("commercial  ");Serial.println(info);
// }
// void audio_icyurl(const char *info){  //homepage
//     Serial.print("icyurl      ");Serial.println(info);
// }
// void audio_lasthost(const char *info){  //stream URL played
//     Serial.print("lasthost    ");Serial.println(info);
// }

//************************************[ screen 12 ]****************************************** Motor
void ui_motor_loop(int i)
{
    if(i > 1 && i < 123) {
        // set the effect to play
        motor_drv.setWaveform(0, i);  // play effect 
        motor_drv.setWaveform(1, 0);       // end waveform

        // play the effect!
        motor_drv.go();
    }
}

void ui_motor_stop(void)
{
    motor_drv.stop();
}

extern void display_sleep(void);

/*
   flags & 0x00003: wakeup sources
         & 0x00010: suspend devices
         & 0xfffe0: devices to suspend
*/

static void suspend_devices(int flags)
{
    // extern TouchDrvCSTXXX touch;
    extern ExtensionIOXL9555 xl9555_io;
    // touch.sleep();
    if (flags & 0x20)    
      hyn_sleep();

    if (lora_is_available()) {
        lora_sleep();
    }

    if (flags & 0x40)
        SerialMon.end();
    
    if (flags & 0x100) {
      SerialAT.end();
      SerialGPS.end();

      Serial1.end();
    }

    if (flags & 0x200)
      SPI.end();

    const uint8_t expands[] = {
        BOARD_XL9555_00_6609_EN,
        BOARD_XL9555_01_LORA_EN,
        BOARD_XL9555_02_GPS_EN,
        BOARD_XL9555_03_1V8_EN,
        BOARD_XL9555_05_MOTOR_EN,
    };
    if (flags & 0x400)
      for (auto pin : expands) {
        xl9555_io.digitalWrite(pin, LOW);
        delay(1);
    }

    const uint8_t expands2[] = {
        BOARD_XL9555_04_LORA_SEL,
        BOARD_XL9555_06_AMPLIFIER,
        BOARD_XL9555_07_TOUCH_RST,
        BOARD_XL9555_10_PWRKEY_EN,
        BOARD_XL9555_11_KEY_RST,
        BOARD_XL9555_12_AUDIO_SEL,
    };
    if (flags & 0x800)
      for (auto pin : expands2) {
        // xl9555_io.digitalWrite(pin, LOW);
        xl9555_io.pinMode(pin, INPUT);
        delay(1);
    }

    const uint8_t pins[] = {
        BOARD_KEYBOARD_INT,
        BOARD_KEYBOARD_LED,

        BOARD_TOUCH_INT,

        BOARD_GYROSCOPE_INT,

        BOARD_EPD_BL,
        BOARD_EPD_DC,
        BOARD_EPD_CS,
        BOARD_EPD_BUSY,
        BOARD_EPD_RST,

        BOARD_SD_CS,

        BOARD_LORA_CS,
        BOARD_LORA_BUSY,
        BOARD_LORA_RST,
        BOARD_LORA_INT,

        BOARD_GPS_RXD,
        BOARD_GPS_TXD,
        BOARD_GPS_PPS,

        BOARD_A7682E_RI,
        BOARD_A7682E_ITR,
        BOARD_A7682E_RXD,
        BOARD_A7682E_TXD,

        BOARD_BOOT_PIN,

        BOARD_I2C_SCL,
        BOARD_I2C_SDA,

        BOARD_SPI_SCK,
        BOARD_SPI_MOSI,
        BOARD_SPI_MISO,
    };

    if (flags & 0x1000)
      for (auto pin : pins) {
        log_i("Set pin %d to open drain\n", pin);
        gpio_reset_pin((gpio_num_t )pin);
        // pinMode(pin, OPEN_DRAIN);
        pinMode(pin, INPUT);
    }

    const uint8_t pins2[] = {
        // BOARD_EPD_RST,
        // BOARD_LORA_RST,

        BOARD_ES8311_MCLK,
        BOARD_ES8311_SCLK,
        BOARD_ES8311_ASDOUT,
        BOARD_ES8311_LRCK,
        BOARD_ES8311_DSDIN,
    };
    if (flags & 0x2000)
      for (auto pin : pins2) {
        log_i("Set pin %d to open drain\n", pin);
        gpio_reset_pin((gpio_num_t )pin);
        // pinMode(pin, OPEN_DRAIN);
        pinMode(pin, OUTPUT);
        digitalWrite(pin, LOW);
    }

    if (flags & 0x4000)
    Wire.end();

    // gpio_reset_pin((gpio_num_t)BOARD_GPS_PPS);
    // gpio_reset_pin((gpio_num_t)BOARD_GPS_RXD);
    // gpio_reset_pin((gpio_num_t)BOARD_GPS_TXD);
    // gpio_reset_pin((gpio_num_t)BOARD_LORA_RST);
    // gpio_reset_pin((gpio_num_t)BOARD_TOUCH_RST);
    // gpio_reset_pin((gpio_num_t)BOARD_LORA_BUSY);

    // digitalWrite(BOARD_A7682E_PWRKEY, LOW);
    // gpio_hold_en((gpio_num_t)BOARD_A7682E_PWRKEY);
    // gpio_deep_sleep_hold_en();
}

void ui_system_sleep_deep(void)
{
    suspend_devices(0xfffffff0);

    // esp_sleep_enable_ext0_wakeup((gpio_num_t)ENCODER_KEY, 0);
    esp_sleep_enable_ext1_wakeup((1UL << BOARD_BOOT_PIN), ESP_EXT1_WAKEUP_ANY_LOW);
    // Hibernate using user keys
    esp_deep_sleep_start();
    //esp_light_sleep_start();
}

int hw_system_sleep(int msec, int flags)
{
    unsigned long wakeup = (1UL << BOARD_BOOT_PIN);
    if (flags & 0x10)
      suspend_devices(flags);
    if (flags & 1) {
      wakeup |= (1UL << BOARD_TOUCH_INT);
    }
    if (flags & 2) {
      wakeup |= (1UL << BOARD_A7682E_RI);
    }
    
    // Can't get KEYBOARD_INT to work. Touch works.
    esp_sleep_enable_ext1_wakeup(wakeup, ESP_EXT1_WAKEUP_ANY_LOW);
    // Wake up every minute; works, but we want to test power
    if (msec)
      esp_sleep_enable_timer_wakeup(1ULL * 1000 * msec); 
    esp_light_sleep_start();

    if (flags & 8) {
      setup_hardware();
    }
    return 0;
}

void ui_system_sleep(void)
{
    disp_sleep(".oO Light sleep");
    Serial.print("Entering light sleep");
    hw_system_sleep(0, 0);
    Serial.print("Exited light sleep");
}
