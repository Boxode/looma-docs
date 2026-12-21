pub mod commands;
pub mod engine;
pub mod models;

use commands::*;

pub fn run() {
    // Modo portable: el perfil del WebView se guarda junto al ejecutable (debe fijarse antes de crear la ventana).
    commands::paths::configure_portable_webview();

    let builder = tauri::Builder::default()
        .setup(|_app| {
            commands::spellcheck::warm_up_dictionaries();
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(feature = "ai")]
            if let tauri::WindowEvent::Destroyed = event {
                commands::mcp_client::shutdown_all();
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                commands::window::on_close_requested(window, api);
            }
        })
        .manage(AppSessionState::default())
        .plugin(tauri_plugin_log::Builder::new().build());

    // Edición completa: con asistente de IA, MCP, claves API y modelo local.
    #[cfg(feature = "ai")]
    let builder = builder.manage(LocalAiState::default()).invoke_handler(tauri::generate_handler![
            open_external_url,
            looma_one_installed,
            looma_gateway_available,
            open_looma_one,
            startup_file,
            suite_recent_touch,
            suite_recent_forget,
            looma_one_account,
            account_oauth_listen,
            minimize_window,
            toggle_maximize_window,
            close_window,
            ack_close_request,
            force_close_window,
            is_window_maximized,
            start_system_dictation,
            set_window_title,
            enter_main_window,
            open_file_dialog,
            open_file_by_path,
            save_file_dialog,
            save_file_direct,
            count_words_rust,
            spellcheck_words_rust,
            spellcheck_suggest,
            spellcheck_suggest_many,
            spellcheck_add_to_dictionary,
            spellcheck_ignore_word,
            spellcheck_get_user_dictionary,
            list_system_fonts_rust,
            render_docx_native_rust,
            list_system_printers,
            open_printer_properties,
            session_open_docx,
            session_click,
            session_proof_pages,
            session_proof_scan,
            session_edit,
            session_save_docx,
            ai_get_config,
            ai_save_config,
            ai_load_doc_memory,
            ai_record_doc_edit,
            ai_update_doc_notes,
            ai_list_doc_memories,
            mcp_connect_server,
            mcp_call_tool,
            ai_complete,
            ai_chat_step,
            ai_test_provider,
            ai_list_models,
            ai_append_chat,
            ai_clear_chat,
            mcp_disconnect_server,
            ai_suggest_inline,
            local_ai_get_status,
            local_ai_refresh_catalog,
            local_ai_install_and_start,
            local_ai_stop,
            local_ai_delete_model
    ]);

    // Edición portable: solo el procesador de textos (ningún comando de IA existe en el ejecutable).
    #[cfg(not(feature = "ai"))]
    let builder = builder.invoke_handler(tauri::generate_handler![
            open_external_url,
            looma_one_installed,
            open_looma_one,
            startup_file,
            suite_recent_touch,
            suite_recent_forget,
            looma_one_account,
            account_oauth_listen,
            minimize_window,
            toggle_maximize_window,
            close_window,
            ack_close_request,
            force_close_window,
            is_window_maximized,
            start_system_dictation,
            set_window_title,
            enter_main_window,
            open_file_dialog,
            open_file_by_path,
            save_file_dialog,
            save_file_direct,
            count_words_rust,
            spellcheck_words_rust,
            spellcheck_suggest,
            spellcheck_suggest_many,
            spellcheck_add_to_dictionary,
            spellcheck_ignore_word,
            spellcheck_get_user_dictionary,
            list_system_fonts_rust,
            render_docx_native_rust,
            list_system_printers,
            open_printer_properties,
            session_open_docx,
            session_click,
            session_proof_pages,
            session_proof_scan,
            session_edit,
            session_save_docx
    ]);

    builder
        .run(tauri::generate_context!())
        .expect("error while running Looma Docs application");
}
