import Perpetual from 'puppyperpetual';

const perpetual = new Perpetual('test_process', {
    process_cmd: 'node ./src/service.js',
    noYAML: true,
})
await perpetual.run();