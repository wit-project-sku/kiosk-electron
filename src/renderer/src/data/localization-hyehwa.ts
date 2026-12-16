import { LOCALIZATION } from './localization.generated';
import { LOCALIZATION_JEJU } from './localization-jeju.generated';

/** FillMe's rows live in the 제주 tab only; they name no venue (롯데 reads them from there too). */
const FILLME_ROWS = Object.fromEntries(
  Object.entries(LOCALIZATION_JEJU).filter(([key]) => key.startsWith('Fillme_')),
) as typeof LOCALIZATION;

/** 혜화 has no Localization tab yet: the shared default table plus the FillMe rows. */
export const LOCALIZATION_HYEHWA: typeof LOCALIZATION = { ...LOCALIZATION, ...FILLME_ROWS };
