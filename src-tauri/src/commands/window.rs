use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, LogicalSize, PhysicalPosition, Position, Size, WebviewWindow};

/// El front confirmó que recibió la petición de cierre y se hará cargo (mostrar aviso de guardado, etc.).
static CLOSE_ACK: AtomicBool = AtomicBool::new(false);

/// Intercepta cualquier cierre de la ventana (botón X, Alt+F4, barra de tareas) para que la interfaz pueda
/// preguntar si se guardan los cambios. Si la interfaz no responde en 2 s (p. ej. se colgó o falló),
/// la ventana se cierra igual: nunca se deja la aplicación imposible de cerrar.
pub fn on_close_requested(window: &tauri::Window, api: &tauri::CloseRequestApi) {
    api.prevent_close();
    CLOSE_ACK.store(false, Ordering::SeqCst);
    let _ = window.emit("looma://close-requested", ());
    let win = window.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(2));
        if !CLOSE_ACK.load(Ordering::SeqCst) {
            let _ = win.destroy();
        }
    });
}

/// La interfaz recibió la petición de cierre y decidirá qué hacer.
#[tauri::command]
pub fn ack_close_request() {
    CLOSE_ACK.store(true, Ordering::SeqCst);
}

/// Cierra la ventana sin volver a preguntar (tras guardar o descartar los cambios).
#[tauri::command]
pub fn force_close_window(window: WebviewWindow) -> Result<(), String> {
    window.destroy().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn minimize_window(window: WebviewWindow) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn toggle_maximize_window(window: WebviewWindow) -> Result<(), String> {
    let is_max = window.is_maximized().map_err(|e| e.to_string())?;
    if is_max {
        window.unmaximize().map_err(|e| e.to_string())
    } else {
        window.maximize().map_err(|e| e.to_string())
    }
}

#[tauri::command]
pub fn close_window(window: WebviewWindow) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn is_window_maximized(window: WebviewWindow) -> bool {
    window.is_maximized().unwrap_or(false)
}

#[tauri::command]
pub fn set_window_title(window: WebviewWindow, title: String) -> Result<(), String> {
    window.set_title(&title).map_err(|e| e.to_string())
}

/// Transición nativa del recuadro compacto de carga (Splash 400x230) a la ventana principal
/// adaptada dinámicamente al área útil del monitor (sin recortar ni arriba ni abajo y sin maximizar).
#[tauri::command]
pub fn enter_main_window(window: WebviewWindow) -> Result<(), String> {
    window.set_resizable(true).map_err(|e| e.to_string())?;
    window
        .set_min_size(Some(Size::Logical(LogicalSize::new(480.0, 500.0))))
        .map_err(|e| e.to_string())?;

    let monitor = window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten());

    if let Some(mon) = monitor {
        let scale = mon.scale_factor().max(1.0);
        let work = mon.work_area();
        let work_w = work.size.width as f64 / scale;
        let work_h = work.size.height as f64 / scale;

        // Ocupar ~88% del área útil (sin superar 1240x800 y dejando margen arriba y abajo)
        let max_w = (work_w - 32.0).max(480.0);
        let max_h = (work_h - 32.0).max(500.0);
        let target_w = (work_w * 0.88).min(1240.0).min(max_w).max(480.0);
        let target_h = (work_h * 0.88).min(800.0).min(max_h).max(500.0);

        window
            .set_size(Size::Logical(LogicalSize::new(target_w, target_h)))
            .map_err(|e| e.to_string())?;

        // Centrar exactamente dentro del área útil (descontando la barra de tareas de Windows)
        let phys_w = (target_w * scale).round();
        let phys_h = (target_h * scale).round();
        let pos_x = work.position.x + ((work.size.width as f64 - phys_w) / 2.0).max(0.0).round() as i32;
        let pos_y = work.position.y + ((work.size.height as f64 - phys_h) / 2.0).max(0.0).round() as i32;

        window
            .set_position(Position::Physical(PhysicalPosition::new(pos_x, pos_y)))
            .map_err(|e| e.to_string())?;
    } else {
        window
            .set_size(Size::Logical(LogicalSize::new(1120.0, 700.0)))
            .map_err(|e| e.to_string())?;
        window.center().map_err(|e| e.to_string())?;
    }

    Ok(())
}

/// Abre el dictado por voz nativo del sistema (Windows: «Escritura por voz», Win + H).
///
/// WebView2 no incluye el servicio de reconocimiento de voz de Chrome, por lo que la Web Speech
/// API falla con `network`. El dictado del sistema escribe en el control con foco (el editor),
/// así que sirve de reemplazo fiable y no requiere claves ni servicios externos.
#[tauri::command]
pub fn start_system_dictation() -> Result<(), String> {
    #[cfg(windows)]
    {
        use std::mem::size_of;
        use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
            SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, VK_LWIN,
        };

        const VK_H: u16 = 0x48;
        fn key(vk: u16, up: bool) -> INPUT {
            INPUT {
                r#type: INPUT_KEYBOARD,
                Anonymous: INPUT_0 {
                    ki: KEYBDINPUT {
                        wVk: vk,
                        wScan: 0,
                        dwFlags: if up { KEYEVENTF_KEYUP } else { 0 },
                        time: 0,
                        dwExtraInfo: 0,
                    },
                },
            }
        }
        let inputs = [
            key(VK_LWIN, false),
            key(VK_H, false),
            key(VK_H, true),
            key(VK_LWIN, true),
        ];
        let sent = unsafe {
            SendInput(inputs.len() as u32, inputs.as_ptr(), size_of::<INPUT>() as i32)
        };
        if sent as usize != inputs.len() {
            return Err("Windows rechazó abrir el dictado por voz (Win + H).".to_string());
        }
        Ok(())
    }
    #[cfg(not(windows))]
    {
        Err("El dictado del sistema solo está disponible en Windows.".to_string())
    }
}
