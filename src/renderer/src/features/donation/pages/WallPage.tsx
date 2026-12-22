import { useInfiniteQuery } from '@tanstack/react-query';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { fetchWallEntriesPage, type WallEntry } from '../api/wall';
import { AppHeader } from '../components/AppHeader';
import { IconSearch } from '../components/Icon';
import { VirtualKeyboard } from '../components/VirtualKeyboard';
import { WallGiverCard } from '../components/WallGiverCard';
import { PageBody } from '../components/layout/PageBody';
import { useDonationStore } from '../store/donationStore';
import { getKioskBridge } from '../utils/kioskBridge';
import { useTheme } from '../theme/ThemeContext';
import { defaultDonationImage } from '../utils/defaultDonationImage';
import { appendKeyboardInput, removeLastHangul } from '../utils/hangulInput';
import './WallPage.css';
import { useDonationText } from '../i18n/useDonationText';

const WALL_PAGE_SIZE = 9;
const SCROLL_LOAD_THRESHOLD = 240;

export function WallPage() {
  const { t, pick } = useDonationText();
  const { theme } = useTheme();
  const [search, setSearch] = useState('');
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const deferredSearch = useDeferredValue(search.trim());
  const searchRef = useRef<HTMLDivElement>(null);
  const keyboardRef = useRef<HTMLDivElement>(null);
  const gridPanelRef = useRef<HTMLDivElement>(null);

  const { donorName, amount, donationType, selectedCampaign, capturedPhotoUrl, submittedRecordId } =
    useDonationStore();

  const { data, isLoading, isError, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: [
        'wallEntries',
        { pageSize: WALL_PAGE_SIZE, targetType: 'CAMPAIGN', donatorName: deferredSearch },
      ],
      initialPageParam: 1,
      queryFn: ({ pageParam }) =>
        fetchWallEntriesPage({
          pageNum: pageParam,
          pageSize: WALL_PAGE_SIZE,
          targetType: 'CAMPAIGN',
          donatorName: deferredSearch,
        }),
      getNextPageParam: (lastPage) => (lastPage.last ? undefined : lastPage.pageNum + 1),
    });

  // Reaching the wall (donation complete): play the video on the kiosk's Monitor 2.
  useEffect(() => {
    getKioskBridge()?.showVideo();
  }, []);

  useEffect(() => {
    if (!keyboardOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (searchRef.current?.contains(target) || keyboardRef.current?.contains(target)) {
        return;
      }
      setKeyboardOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [keyboardOpen]);

  const userEntry: WallEntry | null =
    submittedRecordId == null && selectedCampaign
      ? {
          id: 'current',
          donorName: donorName.trim(),
          amount: amount || 0,
          campaignName: selectedCampaign.title,
          campaignNameI18n: selectedCampaign.titleI18n,
          targetType: 'CAMPAIGN',
          paymentMethod: t(
            donationType === 'regular' ? 'Donation_Wall_Regular' : 'Donation_Wall_OneTime',
          ),
          donatedAt: new Date().toISOString(),
          timeAgo: 'NOW',
          photoUrl: capturedPhotoUrl ?? undefined,
          isNew: true,
        }
      : null;

  const entries = useMemo(() => data?.pages.flatMap((page) => page.content) ?? [], [data]);

  const visibleEntries = useMemo(() => {
    if (!userEntry) return entries;
    const withoutDuplicate = entries.filter((entry) => entry.id !== 'current');
    return [userEntry, ...withoutDuplicate];
  }, [entries, userEntry]);

  const handleGridScroll = useCallback(() => {
    const panel = gridPanelRef.current;
    if (!panel || !hasNextPage || isFetchingNextPage) return;
    const distanceFromEnd = panel.scrollHeight - panel.scrollTop - panel.clientHeight;
    if (distanceFromEnd < SCROLL_LOAD_THRESHOLD) fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const handleKeyPress = (key: string) => {
    if (key === '\n') {
      setKeyboardOpen(false);
      return;
    }
    setSearch((value) => appendKeyboardInput(value, key));
  };

  const themeVars = {
    ['--wall-primary' as string]: theme.primary,
    ['--wall-on-primary' as string]: theme.text.onPrimary,
    ['--wall-text-primary' as string]: theme.text.primary,
    ['--wall-text-secondary' as string]: theme.text.secondary,
    ['--wall-card-bg' as string]: theme.card.background,
    ['--wall-soft-bg' as string]: `color-mix(in srgb, ${theme.secondary} 22%, ${theme.card.background})`,
    ['--wall-soft-border' as string]: `color-mix(in srgb, ${theme.secondary} 55%, ${theme.card.background})`,
    ['--wall-accent-border' as string]: `color-mix(in srgb, ${theme.primary} 65%, ${theme.card.background})`,
  };

  return (
    <PageBody className="wall-page" scroll={false} style={themeVars}>
      <AppHeader subtitle={t('Donation_Common_ThanksSubtitle')} />

      <div className="wall-body" ref={gridPanelRef} onScroll={handleGridScroll}>
        <div className="wall-search-area" ref={searchRef}>
          <div
            className={`wall-search${keyboardOpen ? ' wall-search--on' : ''}`}
            style={keyboardOpen ? { borderColor: theme.primary } : undefined}
          >
            <input
              className="wall-search__input"
              type="text"
              placeholder={t('Donation_Wall_SearchPlaceholder')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onFocus={() => setKeyboardOpen(true)}
              onClick={() => setKeyboardOpen(true)}
            />
            {search.length > 0 && (
              <button
                type="button"
                className="wall-search__clear"
                onClick={(event) => {
                  event.stopPropagation();
                  setSearch('');
                }}
                aria-label={t('Donation_Wall_ClearAria')}
              >
                {t('Donation_Wall_Clear')}
              </button>
            )}
            <IconSearch
              className="wall-search__icon"
              width={71}
              height={68}
              style={{ color: theme.primary }}
            />
          </div>

          {keyboardOpen && (
            <div className="wall-keyboard" ref={keyboardRef}>
              <VirtualKeyboard
                onKeyPress={handleKeyPress}
                onBackspace={() => setSearch((value) => removeLastHangul(value))}
                onSpace={() => setSearch((value) => `${value} `)}
              />
            </div>
          )}
        </div>

        <section className="wall-grid-panel" aria-label={t('Donation_Wall_WallAria')}>
          {isLoading && <p className="wall-status">{t('Donation_Common_Loading')}</p>}
          {isError && (
            <p className="wall-status wall-status--error">
              {t('Donation_Common_HistoryLoadFailed')}
            </p>
          )}
          {!isLoading && !isError && visibleEntries.length === 0 && (
            <p className="wall-status">{t('Donation_Wall_Empty')}</p>
          )}
          {!isLoading && !isError && visibleEntries.length > 0 && (
            <>
              <div className="wall-grid">
                {visibleEntries.map((entry) => (
                  <WallGiverCard
                    key={entry.id}
                    donorName={entry.donorName}
                    amount={entry.amount}
                    campaignName={pick(entry.campaignNameI18n, entry.campaignName)}
                    campaignImageUrl={
                      entry.id === 'current'
                        ? (selectedCampaign?.imageUrl ?? defaultDonationImage)
                        : defaultDonationImage
                    }
                    photoUrl={entry.photoUrl}
                    donatedAt={entry.donatedAt}
                    isNew={entry.isNew}
                  />
                ))}
              </div>
              {hasNextPage && (
                <button
                  type="button"
                  className="wall-load-more"
                  onClick={() => fetchNextPage()}
                  disabled={isFetchingNextPage}
                >
                  {t(isFetchingNextPage ? 'Donation_Common_Loading' : 'Donation_Common_LoadMore')}
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </PageBody>
  );
}
