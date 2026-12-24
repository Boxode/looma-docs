//! Núcleo nativo de Looma Docs, organizado por dominio (ver docs/ARCHITECTURE.md).

pub mod account;
#[cfg(feature = "ai")]
pub mod ai;
pub mod documents;
pub mod engine;
pub mod fonts;
pub mod platform;
pub mod printing;
pub mod spelling;
pub mod suite;

pub fn run() {
    // Modo portable: el perfil del WebView se guarda junto al ejecutable (debe fijarse antes de crear la ventana).
    platform::paths::configure_portable_webview();

    let builder = tauri::Builder::default()
        .setup(|_app| {
            spelling::spellcheck::warm_up_dictionaries();
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(feature = "ai")]
            if let tauri::WindowEvent::Destroyed = event {
                ai::mcp_client::shutdown_all();
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                platform::window::on_close_requested(window, api);
            }
        })
        .manage(documents::session::AppSessionState::default())
        .plugin(tauri_plugin_log::Builder::new().build());

    // Edición completa: con asistente de IA, MCP, claves API y modelo local.
    #[cfg(feature = "ai")]
    let builder = builder.manage(ai::local_ai::LocalAiState::default()).invoke_handler(tauri::generate_handler![
            account::open_external_url,
            suite::looma_one::looma_one_installed,
            suite::looma_gateway::looma_gateway_available,
            suite::looma_one::open_looma_one,
            suite::shared_files::startup_file,
            suite::shared_files::suite_recent_touch,
            suite::shared_files::suite_recent_forget,
            suite::shared_files::looma_one_account,
            account::account_oauth_listen,
            platform::window::minimize_window,
            platform::window::toggle_maximize_window,
            platform::window::close_window,
            platform::window::ack_close_request,
            platform::window::force_close_window,
            platform::window::is_window_maximized,
            platform::window::start_system_dictation,
            platform::window::set_window_title,
            platform::window::enter_main_window,
            documents::files::open_file_dialog,
            documents::files::open_file_by_path,
            documents::files::save_file_dialog,
            documents::files::save_file_direct,
            documents::analytics::count_words_rust,
            spelling::spellcheck::spellcheck_words_rust,
            spelling::spellcheck::spellcheck_suggest,
            spelling::spellcheck::spellcheck_suggest_many,
            spelling::spellcheck::spellcheck_add_to_dictionary,
            spelling::spellcheck::spellcheck_ignore_word,
            spelling::spellcheck::spellcheck_get_user_dictionary,
            ai::secrets::ai_secrets_protected,
            spelling::online::spellcheck_suggest_online,
            spelling::synonyms::spellcheck_synonyms,
            fonts::list_system_fonts_rust,
            documents::render::render_docx_native_rust,
            printing::list_system_printers,
            printing::open_printer_properties,
            documents::session::session_open_docx,
            documents::session::session_click,
            documents::session::session_proof_pages,
            documents::session::session_proof_scan,
            documents::session::session_edit,
            documents::session::session_save_docx,
            ai::mcp::ai_get_config,
            ai::mcp::ai_save_config,
            ai::mcp::ai_load_doc_memory,
            ai::mcp::ai_record_doc_edit,
            ai::mcp::ai_update_doc_notes,
            ai::mcp::ai_list_doc_memories,
            ai::mcp::mcp_connect_server,
            ai::mcp::mcp_call_tool,
            ai::mcp::ai_complete,
            ai::agent::ai_chat_step,
            ai::agent::ai_test_provider,
            ai::agent::ai_list_models,
            ai::mcp::ai_append_chat,
            ai::mcp::ai_clear_chat,
            ai::mcp::mcp_disconnect_server,
            ai::mcp::ai_suggest_inline,
            ai::local_ai::local_ai_get_status,
            ai::local_ai::local_ai_refresh_catalog,
            ai::local_ai::local_ai_install_and_start,
            ai::local_ai::local_ai_stop,
            ai::local_ai::local_ai_delete_model
    ]);

    // Edición portable: solo el procesador de textos (ningún comando de IA existe en el ejecutable).
    #[cfg(not(feature = "ai"))]
    let builder = builder.invoke_handler(tauri::generate_handler![
            account::open_external_url,
            suite::looma_one::looma_one_installed,
            suite::looma_one::open_looma_one,
            suite::shared_files::startup_file,
            suite::shared_files::suite_recent_touch,
            suite::shared_files::suite_recent_forget,
            suite::shared_files::looma_one_account,
            account::account_oauth_listen,
            platform::window::minimize_window,
            platform::window::toggle_maximize_window,
            platform::window::close_window,
            platform::window::ack_close_request,
            platform::window::force_close_window,
            platform::window::is_window_maximized,
            platform::window::start_system_dictation,
            platform::window::set_window_title,
            platform::window::enter_main_window,
            documents::files::open_file_dialog,
            documents::files::open_file_by_path,
            documents::files::save_file_dialog,
            documents::files::save_file_direct,
            documents::analytics::count_words_rust,
            spelling::spellcheck::spellcheck_words_rust,
            spelling::spellcheck::spellcheck_suggest,
            spelling::spellcheck::spellcheck_suggest_many,
            spelling::spellcheck::spellcheck_add_to_dictionary,
            spelling::spellcheck::spellcheck_ignore_word,
            spelling::spellcheck::spellcheck_get_user_dictionary,
            fonts::list_system_fonts_rust,
            documents::render::render_docx_native_rust,
            printing::list_system_printers,
            printing::open_printer_properties,
            documents::session::session_open_docx,
            documents::session::session_click,
            documents::session::session_proof_pages,
            documents::session::session_proof_scan,
            documents::session::session_edit,
            documents::session::session_save_docx
    ]);

    builder
        .run(tauri::generate_context!())
        .expect("error while running Looma Docs application");
}
