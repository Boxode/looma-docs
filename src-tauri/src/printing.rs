use serde::{Deserialize, Serialize};
#[cfg(target_os = "windows")]
use std::process::Command;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemPrinter {
    pub id: String,
    pub name: String,
    pub driver: String,
    pub port: String,
    pub is_default: bool,
    pub is_online: bool,
    pub is_virtual: bool,
    pub status: String,
}

#[cfg(target_os = "windows")]
#[derive(Debug, Deserialize)]
struct WinPrinterRaw {
    #[serde(rename = "Name")]
    name: Option<String>,
    #[serde(rename = "DriverName")]
    driver_name: Option<String>,
    #[serde(rename = "PortName")]
    port_name: Option<String>,
    #[serde(rename = "Default")]
    is_default: Option<bool>,
    #[serde(rename = "WorkOffline")]
    work_offline: Option<bool>,
    #[serde(rename = "PrinterStatus")]
    printer_status: Option<u32>,
    #[serde(rename = "ExtendedPrinterStatus")]
    ext_status: Option<u32>,
}

#[cfg(target_os = "windows")]
fn is_virtual_printer(name: &str, driver: &str, port: &str) -> bool {
    let joined = format!("{} {} {}", name, driver, port).to_ascii_lowercase();
    joined.contains("microsoft print to pdf")
        || joined.contains("microsoft xps")
        || joined.contains("onenote")
        || joined.contains("fax")
        || joined.contains("pdf writer")
        || joined.contains("adobe pdf")
        || joined.contains("foxit")
        || port.to_ascii_uppercase().starts_with("PORTPROMPT")
        || port.to_ascii_uppercase().starts_with("FILE:")
}

/// Detecta las impresoras reales instaladas en Windows y su estado real de conexión
/// (Listo / Sin conexión / Error) sin inventar impresoras ficticias.
#[tauri::command]
pub async fn list_system_printers() -> Result<Vec<SystemPrinter>, String> {
    tauri::async_runtime::spawn_blocking(list_system_printers_sync)
        .await
        .map_err(|e| format!("Error consultando impresoras: {e}"))?
}

fn list_system_printers_sync() -> Result<Vec<SystemPrinter>, String> {
    #[cfg(target_os = "windows")]
    {
        let script = r#"
$ErrorActionPreference = 'SilentlyContinue'
$printers = Get-CimInstance -ClassName Win32_Printer | Select-Object Name, DriverName, PortName, Default, WorkOffline, PrinterStatus, ExtendedPrinterStatus
if (-not $printers) { '[]' } else {
  $arr = @($printers)
  ConvertTo-Json -InputObject $arr -Compress
}
"#;
        let output = Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", script])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("No se pudo consultar el servicio de impresión: {e}"))?;

        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if stdout.is_empty() || stdout == "[]" {
            return Ok(Vec::new());
        }

        let raw_list: Vec<WinPrinterRaw> = if stdout.starts_with('[') {
            serde_json::from_str(&stdout).unwrap_or_default()
        } else {
            serde_json::from_str::<WinPrinterRaw>(&stdout)
                .map(|one| vec![one])
                .unwrap_or_default()
        };

        let mut printers = Vec::new();
        for (idx, raw) in raw_list.into_iter().enumerate() {
            let Some(name) = raw.name.filter(|s| !s.trim().is_empty()) else {
                continue;
            };
            let driver = raw.driver_name.unwrap_or_default();
            let port = raw.port_name.unwrap_or_default();
            let is_default = raw.is_default.unwrap_or(false);
            let work_offline = raw.work_offline.unwrap_or(false);
            let p_status = raw.printer_status.unwrap_or(3);
            let ext_status = raw.ext_status.unwrap_or(0);
            let is_virtual = is_virtual_printer(&name, &driver, &port);

            // Win32_Printer.PrinterStatus: 3 = Idle (Listo), 4 = Printing, 5 = Warmup, 6 = Stopped, 7 = Offline
            let is_offline = work_offline || p_status == 7 || ext_status == 7;
            let is_error = p_status == 1 || p_status == 6 || ext_status == 6;

            let (is_online, status) = if is_offline {
                (false, "Sin conexión".to_string())
            } else if is_error {
                (false, "Error de impresora".to_string())
            } else if p_status == 4 {
                (true, "Imprimiendo".to_string())
            } else {
                (true, "Listo".to_string())
            };

            printers.push(SystemPrinter {
                id: format!("sys_prn_{}", idx),
                name,
                driver,
                port,
                is_default,
                is_online,
                is_virtual,
                status,
            });
        }

        // Ordenar: primero predeterminada, luego físicas en línea, luego virtuales, luego sin conexión
        printers.sort_by_key(|p| {
            let def_rank = if p.is_default { 0 } else { 1 };
            let phys_rank = if !p.is_virtual { 0 } else { 1 };
            let on_rank = if p.is_online { 0 } else { 1 };
            (def_rank, phys_rank, on_rank)
        });

        Ok(printers)
    }

    #[cfg(not(target_os = "windows"))]
    {
        Ok(Vec::new())
    }
}

/// Abre el diálogo nativo de Preferencias de impresión del controlador en Windows (`printui.dll /e`),
/// exactamente igual que el botón "Propiedades de impresora" de Microsoft Word (Main, More Options, Maintenance, etc.).
#[tauri::command]
pub fn open_printer_properties(printer_name: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        if printer_name.trim().is_empty() {
            return Err("Nombre de impresora vacío".to_string());
        }
        Command::new("rundll32.exe")
            .args([
                "printui.dll,PrintUIEntry",
                "/e",
                "/n",
                printer_name.trim(),
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("No se pudieron abrir las propiedades de la impresora: {e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = printer_name;
        Err("No soportado en este sistema operativo".to_string())
    }
}
