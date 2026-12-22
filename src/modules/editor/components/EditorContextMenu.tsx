import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import { executeCommand } from '../core/editorInstance';
import { fileManager } from '@/modules/files/services/fileManager';
import { spellcheckService, SpellcheckIssue } from '@/modules/spelling/services/spellcheckService';
import { SuggestionList } from '@/modules/spelling/components/SuggestionList';
import { useTranslation } from '@/modules/document/hooks/useTranslation';
import {
  Scissors,
  Copy,
  ClipboardText,
  ListBullets,
  ListNumbers,
  ChatCenteredText,
  MagnifyingGlass,
  Table,
  Printer,
  Check,
  SealCheck,
  Trash,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowsInLineHorizontal,
} from '@/shared/icons';

interface EditorContextMenuProps {
  x: number;
  y: number;
  spellIssue: SpellcheckIssue | null;
  proofKind?: 'spelling' | 'grammar';
  onApplyNativeSpell?: (word: string, suggestion: string) => void;
  onAddToDictionary?: (word: string) => void;
  onIgnoreNativeSpell?: (word: string) => void;
  onPastePlainText?: (text: string) => void;
  onClose: () => void;
  onSpellUpdated: () => void;
}

export const EditorContextMenu: React.FC<EditorContextMenuProps> = ({
  x,
  y,
  spellIssue,
  proofKind = 'spelling',
  onApplyNativeSpell,
  onAddToDictionary,
  onIgnoreNativeSpell,
  onPastePlainText,
  onClose,
  onSpellUpdated,
}) => {
  const { appTheme, formatting, isTableActive, openNavigationTab } = useDocumentStore();
  const { t } = useTranslation();
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const clampedLeft = Math.max(8, Math.min(x, window.innerWidth - rect.width - 8));
    const clampedTop = Math.max(8, Math.min(y, window.innerHeight - rect.height - 8));
    setPos({ left: clampedLeft, top: clampedTop });
  }, [x, y, spellIssue, isTableActive]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, [onClose]);

  const itemCls =
    'w-full px-3 py-1.5 flex items-center justify-between gap-4 text-left text-[11.5px] text-[var(--looma-text)] hover:bg-[var(--looma-surface-hover)] transition-colors cursor-pointer';
  const shortcutCls = 'font-mono text-[9.5px] text-[var(--looma-muted)] uppercase';
  const dividerCls = 'border-t border-[var(--looma-hairline)] my-1';

  const run = (fn: () => void) => {
    fn();
    onClose();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={menuRef}
      data-looma-theme={appTheme}
      editor-component="menu"
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: pos.left, top: pos.top }}
      className="fixed z-[110] w-64 bg-[var(--looma-chrome)] text-[var(--looma-text)] border border-[var(--looma-hairline-strong)] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)] rounded-none select-none animate-dropdown"
    >
      {/* 1. Sugerencia ortográfica (rojo) o de acentuación/gramática (azul), estilo Word / WordCraft */}
      {spellIssue && (
        <div className="p-2.5 bg-[var(--looma-bg)] border-b border-[var(--looma-hairline)] space-y-2">
          <div
            className={`flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] ${
              proofKind === 'grammar' ? 'text-[#2563EB]' : 'text-[#DC2626]'
            }`}
          >
            <SealCheck weight="duotone" className="w-3.5 h-3.5" />
            <span>
              {proofKind === 'grammar' ? 'GRAMÁTICA, ESTILO Y PUNTUACIÓN' : t('ctxSpellHeader')}
            </span>
          </div>
          {proofKind === 'spelling' ? (
            <SuggestionList
              word={spellIssue.word}
              primary={spellIssue.suggestion}
              onPick={(replacement: string) =>
              run(() => {
                if (onApplyNativeSpell) {
                  onApplyNativeSpell(spellIssue.word, replacement);
                } else {
                  spellcheckService.applyCorrection({ ...spellIssue, suggestion: replacement });
                }
                onSpellUpdated();
              })}
            />
          ) : (
            <button
              type="button"
              onClick={() =>
                run(() => {
                  if (onApplyNativeSpell) {
                    onApplyNativeSpell(spellIssue.word, spellIssue.suggestion);
                  } else {
                    spellcheckService.applyCorrection(spellIssue);
                  }
                  onSpellUpdated();
                })
              }
              className="w-full px-2.5 py-1.5 rounded-[2px] border border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] hover:brightness-110 flex items-center justify-between text-left cursor-pointer"
            >
              <span className="flex items-center gap-2 text-xs">
                <span
                  className={`line-through opacity-85 ${
                    proofKind === 'grammar' ? 'text-[#2563EB]' : 'text-[#DC2626]'
                  }`}
                >
                  {spellIssue.word}
                </span>
                <span className="text-[var(--looma-muted)]">→</span>
                <strong className="text-[var(--looma-accent)] font-semibold">
                  {spellIssue.suggestion || '(eliminar)'}
                </strong>
              </span>
              <Check weight="bold" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            </button>
          )}
          <p className="text-[10.5px] leading-snug text-[var(--looma-muted-strong)] border-l-2 border-[var(--looma-accent)] pl-2">
            {spellIssue.reason}
          </p>
          <div className="flex items-center justify-between gap-2 pt-0.5">
            {proofKind === 'spelling' && (
              <button
                type="button"
                onClick={() =>
                  run(() => {
                    if (onAddToDictionary) {
                      onAddToDictionary(spellIssue.word);
                    } else {
                      spellcheckService.ignoreWord(spellIssue.word);
                    }
                    onSpellUpdated();
                  })
                }
                className="font-mono text-[9.5px] uppercase tracking-[0.06em] text-[var(--looma-accent)] hover:underline cursor-pointer"
              >
                + Agregar al diccionario
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                run(() => {
                  if (onIgnoreNativeSpell) {
                    onIgnoreNativeSpell(spellIssue.word);
                  } else {
                    spellcheckService.ignoreWord(spellIssue.word);
                  }
                  onSpellUpdated();
                })
              }
              className="font-mono text-[9.5px] uppercase tracking-[0.08em] text-[var(--looma-muted)] hover:text-[var(--looma-text)] cursor-pointer"
            >
              {t('ctxSpellIgnore')}
            </button>
          </div>
        </div>
      )}

      {/* 2. Mini-barra rápida de formato estilo Microsoft Word */}
      <div className="px-2 py-1.5 border-b border-[var(--looma-hairline)] bg-[var(--looma-rail)] flex items-center justify-between gap-1">
        <div className="flex items-center gap-0.5 font-serif text-[12px]">
          <button
            type="button"
            onClick={() => executeCommand.bold()}
            title="Negrita (Ctrl+B)"
            className={`h-6 w-6 rounded-[2px] flex items-center justify-center border font-bold cursor-pointer ${
              formatting.bold
                ? 'border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)]'
                : 'border-transparent hover:bg-[var(--looma-surface-hover)]'
            }`}
          >
            B
          </button>
          <button
            type="button"
            onClick={() => executeCommand.italic()}
            title="Cursiva (Ctrl+I)"
            className={`h-6 w-6 rounded-[2px] flex items-center justify-center border italic cursor-pointer ${
              formatting.italic
                ? 'border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)]'
                : 'border-transparent hover:bg-[var(--looma-surface-hover)]'
            }`}
          >
            I
          </button>
          <button
            type="button"
            onClick={() => executeCommand.underline()}
            title="Subrayado (Ctrl+U)"
            className={`h-6 w-6 rounded-[2px] flex items-center justify-center border underline cursor-pointer ${
              formatting.underline
                ? 'border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)]'
                : 'border-transparent hover:bg-[var(--looma-surface-hover)]'
            }`}
          >
            U
          </button>
          <button
            type="button"
            onClick={() => executeCommand.strikeout()}
            title="Tachado"
            className={`h-6 w-6 rounded-[2px] flex items-center justify-center border line-through cursor-pointer ${
              formatting.strike
                ? 'border-[var(--looma-accent-border)] bg-[var(--looma-accent-soft)] text-[var(--looma-accent)]'
                : 'border-transparent hover:bg-[var(--looma-surface-hover)]'
            }`}
          >
            S
          </button>
        </div>
        <div className="flex items-center gap-0.5 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => executeCommand.sizeAdd()}
            title="Aumentar tamaño"
            className="h-6 px-1.5 rounded-[2px] hover:bg-[var(--looma-surface-hover)] cursor-pointer"
          >
            A+
          </button>
          <button
            type="button"
            onClick={() => executeCommand.sizeMinus()}
            title="Reducir tamaño"
            className="h-6 px-1.5 rounded-[2px] hover:bg-[var(--looma-surface-hover)] cursor-pointer"
          >
            A-
          </button>
        </div>
      </div>

      {/* 3. Portapapeles */}
      <div className="py-1">
        <button type="button" onClick={() => run(() => executeCommand.cut())} className={itemCls}>
          <span className="flex items-center gap-2">
            <Scissors weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            <span>{t('ctxCut')}</span>
          </span>
          <span className={shortcutCls}>Ctrl+X</span>
        </button>
        <button type="button" onClick={() => run(() => executeCommand.copy())} className={itemCls}>
          <span className="flex items-center gap-2">
            <Copy weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            <span>{t('ctxCopy')}</span>
          </span>
          <span className={shortcutCls}>Ctrl+C</span>
        </button>
        <button
          type="button"
          onClick={() =>
            run(() => {
              if (onPastePlainText && navigator.clipboard?.readText) {
                void navigator.clipboard.readText().then((txt) => {
                  if (txt) onPastePlainText(txt);
                });
              } else {
                executeCommand.paste();
              }
            })
          }
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <ClipboardText weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            <span>{t('ctxPaste')}</span>
          </span>
          <span className={shortcutCls}>Ctrl+V</span>
        </button>
        <button
          type="button"
          onClick={() => run(() => executeCommand.pastePlainText())}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <ClipboardText weight="regular" className="w-3.5 h-3.5 text-[var(--looma-muted)]" />
            <span>{t('ctxPastePlain')}</span>
          </span>
          <span className={shortcutCls}>Ctrl+Shift+V</span>
        </button>

        <div className={dividerCls} />

        {/* 4. Listas, Comentarios, Búsqueda y Tabla */}
        <button
          type="button"
          onClick={() => run(() => executeCommand.list('bullet'))}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <ListBullets weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            <span>{t('ctxBullets')}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => run(() => executeCommand.list('ordered'))}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <ListNumbers weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            <span>{t('ctxNumbering')}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => run(() => openNavigationTab('comments'))}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <ChatCenteredText weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            <span>{t('ctxComment')}</span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => run(() => openNavigationTab('search'))}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <MagnifyingGlass weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            <span>{t('ctxSearch')}</span>
          </span>
          <span className={shortcutCls}>Ctrl+F</span>
        </button>

        {/* 5. Opciones contextuales de Tabla si el cursor está en una tabla */}
        {isTableActive ? (
          <>
            <div className={dividerCls} />
            <button
              type="button"
              onClick={() => run(() => executeCommand.insertTableTopRow())}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <ArrowUp className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
                <span>{t('ctxTableRowAbove')}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run(() => executeCommand.insertTableBottomRow())}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <ArrowDown className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
                <span>{t('ctxTableRowBelow')}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run(() => executeCommand.insertTableLeftCol())}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <ArrowLeft className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
                <span>{t('ctxTableColLeft')}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run(() => executeCommand.insertTableRightCol())}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <ArrowRight className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
                <span>{t('ctxTableColRight')}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run(() => executeCommand.mergeTableCell())}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <ArrowsInLineHorizontal className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
                <span>{t('ctxTableMerge')}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run(() => executeCommand.tableDistributeCols())}
              className={itemCls}
            >
              <span className="flex items-center gap-2">
                <Table className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
                <span>Distribuir columnas</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run(() => executeCommand.deleteTableRow())}
              className={`${itemCls} text-[#F43F5E]`}
            >
              <span className="flex items-center gap-2">
                <Trash className="w-3.5 h-3.5" />
                <span>{t('ctxTableDeleteRow')}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run(() => executeCommand.deleteTableCol())}
              className={`${itemCls} text-[#F43F5E]`}
            >
              <span className="flex items-center gap-2">
                <Trash className="w-3.5 h-3.5" />
                <span>Eliminar columna</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => run(() => executeCommand.deleteTable())}
              className={`${itemCls} text-[#F43F5E] font-semibold`}
            >
              <span className="flex items-center gap-2">
                <Trash className="w-3.5 h-3.5" />
                <span>Eliminar tabla</span>
              </span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => run(() => executeCommand.insertTable(3, 3))}
            className={itemCls}
          >
            <span className="flex items-center gap-2">
              <Table weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
              <span>{t('ctxInsertTable')}</span>
            </span>
          </button>
        )}

        <div className={dividerCls} />

        {/* 6. Seleccionar todo e Imprimir / PDF */}
        <button
          type="button"
          onClick={() => run(() => executeCommand.selectAll())}
          className={itemCls}
        >
          <span>{t('ctxSelectAll')}</span>
          <span className={shortcutCls}>Ctrl+E</span>
        </button>
        <button
          type="button"
          onClick={() => run(() => fileManager.exportPdf())}
          className={itemCls}
        >
          <span className="flex items-center gap-2">
            <Printer weight="duotone" className="w-3.5 h-3.5 text-[var(--looma-accent)]" />
            <span>{t('ctxPrintPdf')}</span>
          </span>
          <span className={shortcutCls}>Ctrl+P</span>
        </button>
      </div>
    </div>,
    document.body
  );
};
