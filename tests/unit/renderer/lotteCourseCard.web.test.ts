import { describe, expect, it } from 'vitest';
import type { Shop } from '@shared/types/shop';
import { courseCard, firstSentence } from '@layouts/lotte/lotteDetailItem';

const shop = (over: Partial<Shop>): Shop =>
  ({ id: 1, shopNameKr: '편백집', images: [], ...over }) as Shop;

describe('뭐하지 course row — first sentence', () => {
  it('cuts at the first sentence end, per language', () => {
    expect(firstSentence('편백 찜 전문점입니다. 2인 세트가 있습니다.')).toBe(
      '편백 찜 전문점입니다.',
    );
    expect(firstSentence('Steamed dishes! Sets for two.')).toBe('Steamed dishes!');
    expect(firstSentence('蒸し料理の専門店です。二人セットあり。')).toBe('蒸し料理の専門店です。');
    expect(firstSentence('蒸菜专门店！有双人套餐。')).toBe('蒸菜专门店！');
    expect(firstSentence('भाप वाले व्यंजन। दो लोगों का सेट।')).toBe('भाप वाले व्यंजन।');
  });

  it('does not cut inside a number or an address', () => {
    expect(firstSentence('평점 4.5 의 맛집. 두 번째')).toBe('평점 4.5 의 맛집.');
    expect(firstSentence('See www.example.com for menus')).toBe('See www.example.com for menus');
  });

  it('keeps the whole text when there is no sentence end, and stops at a line break', () => {
    expect(firstSentence('마침표 없는 소개')).toBe('마침표 없는 소개');
    expect(firstSentence('첫 줄 소개\n둘째 줄.')).toBe('첫 줄 소개');
    expect(firstSentence('* 별표로 시작하는 소개. 다음')).toBe('별표로 시작하는 소개.');
  });

  it('is empty for no description', () => {
    expect(firstSentence('')).toBe('');
    expect(firstSentence('   ')).toBe('');
    expect(firstSentence(null)).toBe('');
    expect(firstSentence(undefined)).toBe('');
  });
});

describe('뭐하지 course row — photo and line', () => {
  it('takes the first photo by sort order', () => {
    const card = courseCard(
      shop({
        descriptionKr: '편백 찜 전문점입니다. 2인 세트.',
        images: [
          { imageUrl: 'b.jpg', sortOrder: 2 },
          { imageUrl: 'a.jpg', sortOrder: 1 },
        ] as Shop['images'],
      }),
      'ko',
    );
    expect(card).toEqual({ photo: 'a.jpg', line: '편백 찜 전문점입니다.' });
  });

  it('has no photo slot and no line when the shop has neither', () => {
    expect(courseCard(shop({ descriptionKr: undefined }), 'ko')).toEqual({ photo: null, line: '' });
    expect(courseCard(shop({ images: undefined, descriptionKr: '' }), 'ko')).toEqual({
      photo: null,
      line: '',
    });
  });
});
