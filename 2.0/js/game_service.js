'use strict';
/**
 * game_service.js — сервис рекордов WebSAOS 2.0.
 * Хранит таблицы лидеров и время в играх per-user в IndexedDB.
 * Доступен приложениям через API: saos.game.submitScore / saos.game.leaderboard.
 */
window.GameService = {
  data: { leaderboards: {}, timeSpent: {} },
  MAX_ENTRIES: 10,

  async init() {
    const user = VFS.currentUser;
    if (!user) return;
    this.data = (await window.idb.get(`websaos_games_${user}`)) || { leaderboards: {}, timeSpent: {} };
  },

  async save() {
    if (VFS.currentUser) await window.idb.set(`websaos_games_${VFS.currentUser}`, this.data);
  },

  /** Сохранить результат. Возвращает занятое место (1 = лучший) или null, если не попал в топ. */
  async submitScore(gameId, score) {
    const id = String(gameId || 'default');
    const num = Number(score);
    if (!isFinite(num)) throw new Error('Очки должны быть числом');
    const board = this.data.leaderboards[id] || (this.data.leaderboards[id] = []);
    board.push({ score: num, date: new Date().toISOString() });
    board.sort((a, b) => b.score - a.score);
    this.data.leaderboards[id] = board.slice(0, this.MAX_ENTRIES);
    await this.save();
    const idx = this.data.leaderboards[id].findIndex(e => e.score === num);
    return idx >= 0 ? idx + 1 : null;
  },

  async logTime(gameId, seconds) {
    const id = String(gameId || 'default');
    this.data.timeSpent[id] = (this.data.timeSpent[id] || 0) + Number(seconds || 0);
    await this.save();
  },

  /** Топ-10 по игре: [{ score, date }] */
  getLeaderboard(gameId) { return this.data.leaderboards[String(gameId || 'default')] || []; },

  /** Лучший результат по игре или null */
  getBest(gameId) {
    const b = this.getLeaderboard(gameId);
    return b.length ? b[0].score : null;
  },

  getTimeSpentMinutes(gameId) {
    return Math.floor((this.data.timeSpent[String(gameId || 'default')] || 0) / 60);
  },

  /** Список игр, у которых есть рекорды */
  getGameIds() { return Object.keys(this.data.leaderboards).filter(k => this.data.leaderboards[k].length); },
};
