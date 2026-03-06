import sys
import os
import threading
import webbrowser
import time
import configparser
import tkinter as tk
from tkinter import simpledialog, messagebox

import pystray
from PIL import Image
import uvicorn

_server_thread = None
_server = None
_current_port = 8000
_server_running = False
_tray_icon = None
_lan_enabled = False

def get_base_path():
    if getattr(sys, 'frozen', False):
        return sys._MEIPASS
    return os.path.dirname(os.path.abspath(__file__))

def get_data_path():
    if getattr(sys, 'frozen', False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))

CONFIG_PATH = os.path.join(get_data_path(), "config.ini")

def load_config():
    global _lan_enabled
    config = configparser.ConfigParser()
    if os.path.exists(CONFIG_PATH):
        config.read(CONFIG_PATH)
        try:
            _lan_enabled = config['server'].getboolean('lan', fallback=False)
            return int(config['server']['port'])
        except:
            pass
    return 8000

def save_config():
    config = configparser.ConfigParser()
    config['server'] = {
        'port': str(_current_port),
        'lan': str(_lan_enabled)
    }
    with open(CONFIG_PATH, 'w') as f:
        config.write(f)

def get_icon():
    icon_path = os.path.join(get_base_path(), "favicon.ico")
    return Image.open(icon_path)

def start_server(port):
    global _server, _server_running
    from main import app
    try:
        host = "0.0.0.0" if _lan_enabled else "127.0.0.1"
        config = uvicorn.Config(app, host=host, port=port, log_config=None)
        _server = uvicorn.Server(config)
        _server_running = True
        _server.run()
    except Exception as e:
        import traceback
        with open(os.path.join(get_data_path(), "error.log"), "w") as f:
            f.write(traceback.format_exc())
    finally:
        _server_running = False

def stop_server():
    global _server, _server_running
    if _server:
        _server.should_exit = True
        _server_running = False

def restart_server(port):
    global _server_thread, _current_port
    stop_server()
    time.sleep(2)
    _current_port = port
    save_config()
    _server_thread = threading.Thread(target=start_server, args=(port,), daemon=True)
    _server_thread.start()
    time.sleep(2)

def open_browser(icon=None, item=None):
    webbrowser.open(f"http://localhost:{_current_port}")

def change_port(icon, item):
    def show_dialog():
        root = tk.Tk()
        root.title("Change Port")
        root.geometry("300x120")
        root.resizable(False, False)
        root.attributes('-topmost', True)
        root.focus_force()

        tk.Label(root, text=f"Current port: {_current_port}", pady=5).pack()
        tk.Label(root, text="New port (1024-65535):").pack()

        entry = tk.Entry(root, width=20)
        entry.insert(0, str(_current_port))
        entry.pack(pady=5)
        entry.focus_set()

        def on_ok():
            try:
                port = int(entry.get())
                if 1024 <= port <= 65535:
                    root.destroy()
                    threading.Thread(target=restart_server, args=(port,), daemon=True).start()
                    time.sleep(3)
                    webbrowser.open(f"http://localhost:{port}")
                else:
                    messagebox.showerror("Error", "Port must be between 1024 and 65535")
            except ValueError:
                messagebox.showerror("Error", "Invalid port number")

        def on_cancel():
            root.destroy()

        btn_frame = tk.Frame(root)
        btn_frame.pack(pady=5)
        tk.Button(btn_frame, text="OK", width=8, command=on_ok).pack(side=tk.LEFT, padx=5)
        tk.Button(btn_frame, text="Cancel", width=8, command=on_cancel).pack(side=tk.LEFT, padx=5)

        root.bind('<Return>', lambda e: on_ok())
        root.bind('<Escape>', lambda e: on_cancel())
        root.mainloop()

    threading.Thread(target=show_dialog, daemon=True).start()

def toggle_server(icon, item):
    global _server_running
    if _server_running:
        stop_server()
        update_menu(icon)
    else:
        threading.Thread(target=start_server, args=(_current_port,), daemon=True).start()
        time.sleep(2)
        update_menu(icon)

def toggle_lan(icon, item):
    global _lan_enabled
    was_running = _server_running
    _lan_enabled = not _lan_enabled
    save_config()
    if was_running:
        def restart_and_update():
            restart_server(_current_port)
            update_menu(icon)
        threading.Thread(target=restart_and_update, daemon=True).start()
    else:
        update_menu(icon)

def update_menu(icon):
    icon.menu = build_menu()

def build_menu():
    server_label = "Stop server" if _server_running else "Start server"
    lan_label = "Disable LAN access" if _lan_enabled else "Enable LAN access"
    return pystray.Menu(
        pystray.MenuItem("🍌 Open Zamunda.RIP", open_browser, default=True),
        pystray.MenuItem("Change port", change_port),
        pystray.MenuItem(server_label, toggle_server),
        pystray.MenuItem(lan_label, toggle_lan),
        pystray.Menu.SEPARATOR,
        pystray.MenuItem("✖ Exit", exit_app),
    )

def exit_app(icon, item):
    stop_server()
    icon.stop()
    os._exit(0)

def main():
    global _server_thread, _current_port, _tray_icon

    _current_port = load_config()

    _server_thread = threading.Thread(target=start_server, args=(_current_port,), daemon=True)
    _server_thread.start()
    time.sleep(2)
    webbrowser.open(f"http://localhost:{_current_port}")

    icon = pystray.Icon(
        name="ZamundaRIP",
        icon=get_icon(),
        title="Zamunda.RIP",
        menu=build_menu(),
    )
    _tray_icon = icon
    icon.run()

if __name__ == "__main__":
    main()