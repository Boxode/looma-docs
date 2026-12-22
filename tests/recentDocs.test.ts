import { describe, it, expect, beforeEach } from 'vitest';
import { recentDocsService } from '@/modules/files/services/recentDocsService';

describe('recentDocsService', () => {
  beforeEach(() => localStorage.clear());
  it('starts empty and tolerates corrupt JSON or wrong types', () => {
    expect(recentDocsService.getRecentDocs()).toEqual([]);
    for (const bad of ['{', 'null', '"x"', '123', '{"a":1}', '[1,2,3]', '[null]']) {
      localStorage.setItem('looma_recent_documents_v1', bad);
      expect(() => recentDocsService.getRecentDocs()).not.toThrow();
      expect(Array.isArray(recentDocsService.getRecentDocs())).toBe(true);
    }
  });
});
