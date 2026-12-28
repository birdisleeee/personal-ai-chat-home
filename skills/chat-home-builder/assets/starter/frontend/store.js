// 每个聊天是一个独立的本机快照。revision 防止另一个标签页静默覆盖较新的内容。
window.openChatStore = async function (namespace) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open(namespace, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('chats', { keyPath: 'id' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  db.onversionchange = () => db.close();
  function transact(run) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction('chats', 'readwrite');
      const store = tx.objectStore('chats');
      let result, failure;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure || tx.error || new Error('写入失败'));
      run(store, value => { result = value; }, () => {
        failure = new Error('此聊天已在其他页面更改，请保留输入并刷新。');
        tx.abort();
      });
    });
  }
  return {
    readOrCreate(first) {
      return transact((s, done) => {
        const request = s.getAll();
        request.onsuccess = () => {
          if (request.result.length) done(request.result);
          else { s.add(first); done([first]); }
        };
      });
    },
    put(chat, remove = false) {
      return transact((s, done, conflict) => {
        const request = s.get(chat.id);
        request.onsuccess = () => {
          if ((request.result?.revision ?? -1) !== chat.revision) return conflict();
          if (remove) s.delete(chat.id);
          else s.put({ ...chat, revision: chat.revision + 1 });
          done(chat.revision + 1);
        };
      });
    }
  };
};
