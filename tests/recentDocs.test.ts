import { describe, it, expect, beforeEach } from 'vitest';
import { recentDocsService } from '@/services/io/recentDocsService';

describe('recentDocsService', () => {
  beforeEach(() => localStorage.clear());
  it('arranca vacío y tolera JSON corrupto o con tipos incorrectos', () => {
    expect(recentDocsService.getRecentDocs()).toEqual([]);
    for (const bad of ['{', 'null', '"x"', '123', '{"a":1}', '[1,2,3]', '[null]']) {
      localStorage.setItem('looma_recent_documents_v1', bad);
      expect(() => recentDocsService.getRecentDocs()).not.toThrow();
      expect(Array.isArray(recentDocsService.getRecentDocs())).toBe(true);
    }
  });
});
