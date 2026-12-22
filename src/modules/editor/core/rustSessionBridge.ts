import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { NativeEditOp } from '@/shared/native/nativeCompute';

type RustSessionHandler = (op: NativeEditOp, markModified?: boolean) => void;

let activeHandler: RustSessionHandler | null = null;

export function registerRustSessionHandler(handler: RustSessionHandler | null): void {
  activeHandler = handler;
}

/**
 * Si el documento activo está corriendo en la sesión nativa de Rust (`EditorSession`),
 * despacha la operación directamente al core Rust y devuelve `true`.
 */
export function dispatchToRustSession(op: NativeEditOp, markModified = true): boolean {
  if (useDocumentStore.getState().editorViewMode !== 'docx-fidelity' || !activeHandler) {
    return false;
  }
  activeHandler(op, markModified);
  return true;
}
