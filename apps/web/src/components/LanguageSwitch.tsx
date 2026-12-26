import { getLocale } from '@/lib/i18n';
import { setLocale } from '@/lib/locale-action';

/** One button that switches to the other language, labelled in that language. */
export async function LanguageSwitch() {
  const other = (await getLocale()) === 'ar' ? { code: 'en', dir: 'ltr', label: 'English' } : { code: 'ar', dir: 'rtl', label: 'العربية' };
  return (
    <form action={setLocale}>
      <input type="hidden" name="locale" value={other.code} />
      <button className="btn secondary language" lang={other.code} dir={other.dir}>{other.label}</button>
    </form>
  );
}
