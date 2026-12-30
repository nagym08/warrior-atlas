import { describe, expect, it } from 'vitest';
import { formatModelUrl, resolveModelUrl } from '@/data/modelUrl';

describe('modelUrl resolution', () => {
  it('defaults to local /models path when base URL is omitted or blank', () => {
    expect(formatModelUrl('great_helm.glb')).toBe('/models/great_helm.glb');
    expect(formatModelUrl('/surcoat.glb', '   ')).toBe('/models/surcoat.glb');
    expect(resolveModelUrl('shield.glb')).toBe('/models/shield.glb');
  });

  it('normalizes trailing slashes on CDN base URLs and leading slashes on filenames', () => {
    expect(
      formatModelUrl('mail_hauberk.glb', 'https://assets.example.com/models'),
    ).toBe('https://assets.example.com/models/mail_hauberk.glb');
    expect(
      formatModelUrl('/sword_belt.glb', 'https://assets.example.com/models///'),
    ).toBe('https://assets.example.com/models/sword_belt.glb');
  });
});
