import { ArrowLeft as Left, ArrowRight as Right, ChevronLeft as Before, ChevronRight as After } from 'lucide-react-native';
import { language } from '../../i18n/app';
import { isRtl } from '../../i18n/app/core';

/** Back and forward arrows. They point the other way in Arabic, Urdu and Persian. */
export const rtl = isRtl(language);
export const ArrowLeft = rtl ? Right : Left;
export const ArrowRight = rtl ? Left : Right;
export const ChevronLeft = rtl ? After : Before;
export const ChevronRight = rtl ? Before : After;
/** The same for Ionicons. */
export const backIcon = rtl ? 'arrow-forward' : 'arrow-back';
export const nextIcon = rtl ? 'chevron-back' : 'chevron-forward';
