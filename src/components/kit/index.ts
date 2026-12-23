import { KIT_FONTS } from '../../kit/fonts'
import { loadFonts } from '../../lib/fonts'
import { KitRoute } from './KitRoute'

/** Words are measured on a canvas, so the typefaces have to be there before the first render. */
export async function openKit() {
  await loadFonts(KIT_FONTS)
  return { default: KitRoute }
}
