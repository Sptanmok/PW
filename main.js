const exifr = require('exifr');
const sharp = require('sharp');
const fs = require('fs');
const yaml = require('js-yaml');
const config = yaml.load(fs.readFileSync('./config.yaml', 'utf8'));
const { zh_CN , en_US } = require('./src/language.lang');
async function processImage() {
    if(config.ConvertFormat!=='webp' && config.ConvertFormat!=='avif') {
        console.error('Invalid convert format. Please specify either "webp" or "avif".');
        return [];
    }
    let mobanTemplate = fs.readFileSync('./src/amoban.html', 'utf8');
    mobanTemplate = mobanTemplate.replace("{{Metadata_lang}}", config.language=="zh-CN"?zh_CN.Metadata:en_US.Metadata)
    let allmusicfilename = fs.readdirSync("./src/pictures");
    const nregex = /\.(jpg|jpeg|jpe|jif|jfif|pjpeg|pjp|png|gif|bmp|dib|rle|tif|tiff|webp|avif|heic|heif|jp2|j2k|exr)$/i;
    allmusicfilename = allmusicfilename.filter(item => nregex.test(item));
    for (let i = 0; i < allmusicfilename.length; i++) {
        const element = allmusicfilename[i];
        const filePath = `./src/pictures/${element}`;
        let outputFilePath;
        try {
            if(config.ConvertFormat=='webp') {
                outputFilePath = `./dist/pictures/${element.split('.').slice(0, -1).join('.')}.webp`;
                if(!fs.existsSync(outputFilePath)){
                    await sharp(filePath).toFormat('webp').toFile(outputFilePath);
                }
            } else if(config.ConvertFormat=='avif') {
                outputFilePath = `./dist/pictures/${element.split('.').slice(0, -1).join('.')}.avif`;
                if(!fs.existsSync(outputFilePath)){
                    await sharp(filePath).toFormat('avif').toFile(outputFilePath);
                }
            } 
        } catch (error) {
            console.error(`Error processing image ${filePath}:`, error);
            continue;
        }
        const metadata = await exifr.parse(filePath, true);
        let metadataHTMLString = '';
        for(const metadata_name of config.metadata){
            const value = metadata[metadata_name];
            if(!value){
                continue;
            }
            if(config.language=="zh-CN"){
                metadataHTMLString += `<li><strong>${zh_CN[metadata_name]}</strong>: ${value}</li>`;
            }else if(config.language=="en-US"){
                metadataHTMLString += `<li><strong>${en_US[metadata_name]}</strong>: ${value}</li>`;
            }
        }
        
        const htmlContent = mobanTemplate
            .replace('{{image}}', outputFilePath.replace('dist/', ''))
            .replace('{{metadata}}', metadataHTMLString);
        fs.writeFileSync(`./dist/${element.split('.').slice(0, -1).join('.')}.html`, htmlContent);
    }
}
processImage()