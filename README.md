# 🍌 ZamundaRIP — Вечният Архив

**ZamundaRIP** е локално приложение за търсене в архива на **Zamunda**, **ArenaBG** и **Zelka**.  
Работи на Windows, Linux и Docker. Не изисква интернет след инсталацията.

---

## 📋 Съдържание

- [Какво е това?](#какво-е-това)
- [Изисквания](#изисквания)
- [Инсталация на базата данни](#инсталация-на-базата-данни)
- [Windows](#windows)
- [Linux Desktop](#linux-desktop)
- [Linux Server (systemd)](#linux-server-systemd)
- [Docker](#docker)
- [Настройки](#настройки)
- [Сборка от сорс код](#сборка-от-сорс-код)

---

## Какво е това?

Zamunda, ArenaBG и Zelka вече не са достъпни. ZamundaRIP запазва техния архив и ти позволява да търсиш в него локално от твоя компютър или сървър — без реклами, без регистрация, без интернет.

Търсиш филм, сериал или музика — намираш магнет линк и го отваряш директно в торент клиента си.

---

## Изисквания

| Платформа | Изисквания |
|-----------|-----------|
| Windows | Windows 10/11 64-bit |
| Linux | Python 3.10+, pip |
| Docker | Docker + Docker Compose |

**Базата данни е задължителна за всички платформи** — без нея приложението няма какво да търси.

---

## Инсталация на базата данни

Базата данни не е включена в repo-то поради размера (~300MB+).

1. Свали `zamunda_archive.db` от един от следните линкове:
   - [DataNodes](https://datanodes.to/l3thijk8iwgg)
   - [MultiUp](https://multiup.io/294923a8251c1785cdf4ebbc019b8f22)
2. Постави файла в инсталационната папка:
   - **Linux / Docker:** до `main.py` или `run.py`

---

## Windows

### Инсталация

1. Свали `ZamundaRIP-Setup-v1.0.0.exe` от [Releases](../../releases)
2. Стартирай инсталатора
3. Избери порт (по подразбиране: `8000`)
4. Стартирай `ZamundaRIP.exe`

### Използване

- Иконата на банана се появява в системния трей (до часовника)
- Кликни върху нея за менюто
- Отвори браузъра на `http://localhost:8000`

### Тray меню

| Опция | Описание |
|-------|----------|
| Open ZamundaRIP | Отваря браузъра |
| Change port | Смяна на порта |
| Stop / Start server | Спира или стартира сървъра |
| Enable / Disable LAN access | Позволява достъп от други устройства в мрежата |
| Exit | Затваря приложението |

> **LAN достъп** — ако го включиш, можеш да търсиш от телефона или друг компютър в същата мрежа на `http://IP_НА_КОМПЮТЪРА:8000`

---

## Linux Desktop

### Инсталация

```bash
# Клонирай репото
git clone https://github.com/codeobfuscation/Zamunda.RIP-Self-Hosted.git
cd Zamunda.RIP-Self-Hosted

# Инсталирай зависимостите
pip3 install -r app/requirements.txt

# Копирай базата данни
cp /path/to/zamunda_archive.db app/

# Стартирай
bash run.sh
```

### Достъп

Отвори браузъра на `http://localhost:8000`

### Смяна на порт или хост

```bash
ZAMUNDA_PORT=9000 ZAMUNDA_HOST=0.0.0.0 bash run.sh
```

---

## Linux Server (systemd)

Подходящо за домашен сървър, NAS или VPS — стартира автоматично при зареждане.

### Инсталация

```bash
# Клонирай репото
git clone https://github.com/codeobfuscation/Zamunda.RIP-Self-Hosted.git
sudo cp -r Zamunda.RIP-Self-Hosted /opt/zamundarip

# Копирай базата данни
sudo cp /path/to/zamunda_archive.db /opt/zamundarip/app/

# Инсталирай зависимостите
cd /opt/zamundarip
pip3 install -r app/requirements.txt

# Редактирай service файла — смени YOUR_USER с твоето потребителско име
nano zamundarip.service

# Инсталирай услугата
sudo cp zamundarip.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable zamundarip
sudo systemctl start zamundarip
```

### Проверка

```bash
sudo systemctl status zamundarip
```

### Достъп

Отвори браузъра на `http://localhost:8000`  
Или от друго устройство: `http://IP_НА_СЪРВЪРА:8000`

За да го направиш достъпен от мрежата, смени в `zamundarip.service`:
```
Environment=ZAMUNDA_HOST=0.0.0.0
```

---

## Docker

Най-лесният начин за стартиране на Linux сървър.

### Инсталация

```bash
# Клонирай репото
git clone https://github.com/codeobfuscation/Zamunda.RIP-Self-Hosted.git
cd Zamunda.RIP-Self-Hosted

# Копирай базата данни до docker-compose.yml
cp /path/to/zamunda_archive.db .

# Стартирай
docker compose up -d
```

### Достъп

Отвори браузъра на `http://localhost:8000`  
Или от друго устройство: `http://IP_НА_СЪРВЪРА:8000`

### Полезни команди

```bash
# Спри
docker compose down

# Виж логове
docker compose logs -f

# Рестартирай
docker compose restart
```

### Смяна на порт

В `docker-compose.yml` промени:
```yaml
ports:
  - "9000:8000"
```
След това `docker compose up -d` отново.

---

## Настройки

### Windows
Настройките се пазят в `config.ini` в инсталационната папка. Можеш да ги смениш и от tray менюто.

### Linux / Docker
Настройките се подават като environment variables:

| Променлива | По подразбиране | Описание |
|-----------|----------------|----------|
| `ZAMUNDA_HOST` | `127.0.0.1` | Хост (използвай `0.0.0.0` за LAN достъп) |
| `ZAMUNDA_PORT` | `8000` | Порт |

---

## Сборка от сорс код

Ако искаш сам да компилираш `.exe` за Windows:

```bash
# Инсталирай зависимостите
pip install -r app/requirements.txt
pip install pyinstaller pystray pillow

# Компилирай
cd app
python -m PyInstaller ZamundaRIP.spec

# Копирай базата данни
copy zamunda_archive.db dist\ZamundaRIP\
```

За инсталатора използвай [Inno Setup](https://jrsoftware.org/isinfo.php) с файла `installer/ZamundaRIP.iss`.

---

## ⚠️ Отказ от отговорност

Този проект е изцяло за образователни цели и дигитално съхранение. Не хостваме торент файлове — само метаданни и магнет линкове. Потребителят носи пълна отговорност за използването на приложението.

---

*Направено с 🍌 от [codeobfuscation](https://github.com/codeobfuscation)*