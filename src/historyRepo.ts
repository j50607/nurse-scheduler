import { IdbRepo } from './core/historyIdb'

/** 目前使用瀏覽器 IndexedDB；日後換成後端（如 MySQL）只需改這一行 */
export const repo = new IdbRepo()
