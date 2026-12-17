import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {inspect,summary,CheckError} from './src/check.js';

// No outbound traffic. Never echo file paths, cells, or native errors.
const [input,option,target,...extra]=process.argv.slice(2);
let source;
try {
  if(!input || extra.length || (option!==undefined && (option!=='--save' || !target)))
    throw new CheckError('USAGE_node_cli.js_file.csv_--save_copy.csv');
  source=await open(input,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  const stat=await source.stat();
  if(!stat.isFile() || stat.size>5*1024*1024)throw new CheckError('CHECK_FILE_SIZE');
  const data=await source.readFile();
  const file=inspect(new TextDecoder('utf-8',{fatal:true}).decode(data));
  if(!file)throw new CheckError('UNKNOWN_CSV');
  const report=summary(file);
  if(report.needsReview)process.exitCode=2;
  else if(target) {
    if(!/\.csv$/i.test(target) || !canSave(file))throw new CheckError('CHECK_OUTPUT');
    const copy=await open(target,'wx',0o600);
    try{await copy.writeFile(file.csvText)}finally{await copy.close()}
    report.copyCreated=true;
  }
  console.log(JSON.stringify(report));
} catch(e) {
  console.error(JSON.stringify({error:e instanceof CheckError?e.message:'CHECK_FILE_OR_DESTINATION'}));
  process.exitCode=1;
} finally { await source?.close(); }
import {canSave} from './src/check.js';
