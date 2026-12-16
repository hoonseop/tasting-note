// 개발용: 주최자 비밀번호를 바꿀 때 js/host-auth.js 의 HOST_HASH 값을 만든다.
// 실행: node tools/host-password.mjs 새비밀번호
import { createHash } from 'node:crypto';

const pw = process.argv[2];
if (!pw) { console.error('사용법: node tools/host-password.mjs 새비밀번호'); process.exit(1); }
console.log(createHash('sha256').update('tasting-note-host:' + pw.trim()).digest('hex'));
