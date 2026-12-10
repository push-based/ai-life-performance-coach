import { posix } from '@ai-coach/util-path';
import { PARA_FOLDERS, RAW_FOLDER } from '../note/para.js';

export const RAW_ROOT = posix.join(PARA_FOLDERS.resources, RAW_FOLDER);
export const RAW_PDF = 'e-book.pdf';
export const RAW_TEXT = 'text.md';
export const RAW_CHAPTERS = 'chapters';
export const RAW_ASSETS = 'assets';
