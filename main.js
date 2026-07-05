const exifr = require('exifr');
const sharp = require('sharp');
const fs = require('fs');
const yaml = require('js-yaml');
const marked = require('marked');
const config = yaml.load(fs.readFileSync('./config.yaml', 'utf8'));
const { zh_CN , en_US , icon } = require('./src/language.lang');
async function processImage() {
    if(config.ConvertFormat!=='webp' && config.ConvertFormat!=='avif') {
        console.error('Invalid convert format. Please specify either "webp" or "avif".');
        return [];
    }
    let mobanTemplateN = fs.readFileSync('./src/amoban.html', 'utf8');
    let indexmobanTemplate = fs.readFileSync('./src/indexmoban.html', 'utf8');
    mobanTemplateN = mobanTemplateN.replace("{{Metadata_lang}}", config.language=="zh-CN"?zh_CN.Metadata:en_US.Metadata)
    const nregex = /\.(jpg|jpeg|jpe|jif|jfif|pjpeg|pjp|png|gif|bmp|dib|rle|tif|tiff|webp|avif|heic|heif|jp2|j2k|exr)$/i;
    const allfilename = fs.readdirSync("./src/pictures").filter(item => nregex.test(item));
    const allpostfilename = fs.readdirSync("./src/posts").filter(item => item.endsWith('.md'));
    let page_flashcards ="";
    let cards=[];
    for (let i = 0; i < allfilename.length; i++) {
        let mobanTemplate=mobanTemplateN
        const element = allfilename[i];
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
        let date = metadata.DateTimeOriginal.toDateString();
        const md_data=parsing_markdown(filePath);
        if(md_data.metadata&&Object.keys(md_data.metadata)!==0){
            if(md_data.metadata.title){
                mobanTemplate=mobanTemplate.replace('<h1 style="display: none;">{{title}}</h1>',`<h1>${md_data.metadata.title}</h1>`)
                mobanTemplate=mobanTemplate.replace('{{title}}',md_data.metadata.title)
            }
            if(md_data.metadata.note){
                mobanTemplate=mobanTemplate.replace('<p style="display: none" class="note">{{note}}</p>',`<p class="note">————${md_data.metadata.note}</p>`)
            }
            if(md_data.metadata.date){
                date=(new Date(md_data.metadata.date)).toISOString().split('T')[0]
            }
        }
        if(md_data.html){
            mobanTemplate=mobanTemplate.replace('<p style="display: none">{{md}}</p>',`<p>${md_data.html}</p>`)
        }
        
        //const date=`${metadata.DateTimeOriginal.getFullYear()}-${metadata.DateTimeOriginal.getMonth()+1}-${metadata.DateTimeOriginal.getDate()}`
        
        const card_date_index=cards.findIndex(item => item.date == date);
        if(card_date_index===-1){
            cards.push({date,html:making_a_flashcard(metadata,outputFilePath,md_data)})
        }else{
            cards[card_date_index].html+=making_a_flashcard(metadata,outputFilePath,md_data)
        }
        let metadataHTMLString = '';
        for(let i=0;i<config.metadata.length;i++){
            let value = metadata[config.metadata[i]];
            if(!value){
                continue;
            }
            if(config.metadata[i]=="ExposureTime"&&value<1&&config.Exposure_Time_Fraction){
                value="1/"+Math.round(1/value)
            }
            if(config.metadata[i]=="Model"&&value.indexOf(metadata.Make)==-1&&config.Model_comes_with_manufacturer){
                value=metadata.Make+" "+value
            }
            if(config.language=="zh-CN"){
                metadataHTMLString += `<li><strong>${zh_CN[config.metadata[i]]}</strong>: ${value}</li>`;
            }else if(config.language=="en-US"){
                metadataHTMLString += `<li><strong>${en_US[config.metadata[i]]}</strong>: ${value}</li>`;
            }
        }
        
        const htmlContent = mobanTemplate
            .replace('{{title}}',outputFilePath.replace('dist/pictures/', ''))
            .replace('{{image}}', outputFilePath.replace('dist/', ''))
            .replace('{{metadata}}', metadataHTMLString);
        fs.writeFileSync(`./dist/${element.split('.').slice(0, -1).join('.')}.html`, htmlContent);
    }
    cards.sort((a, b) => new Date(b.date) - new Date(a.date));
    let all_cards="";
    for(let i=0;i<cards.length;i++){
        all_cards+=`<div><h1 class="date_text">${cards[i].date.replace(/\-/g," ")}</h1><main class="gallery-grid">${cards[i].html}</main></div>`
    }
    indexmobanTemplate=indexmobanTemplate.replace("{{cards}}",all_cards).replace(/{{title}}/g,config.title)
    fs.writeFileSync(`./dist/index.html`, indexmobanTemplate)
}
function making_a_flashcard(metadata,outputFilePath,md_data){
    let html_abbreviated_metadata = "";
    for(let i=0;i<config.abbreviated_metadata.length;i++){
        let value = metadata[config.abbreviated_metadata[i]];
        if(config.abbreviated_metadata[i]=="ExposureTime"&&value<1&&config.Exposure_Time_Fraction){
            value="1/"+Math.round(1/value)
        }
        if(config.abbreviated_metadata[i]=="Model"&&value.indexOf(metadata.Make)==-1&&config.Model_comes_with_manufacturer){
            value=metadata.Make+" "+value
        }
        html_abbreviated_metadata += `<span>${icon[config.abbreviated_metadata[i]]}${value}</span>`
        if(i!==config.abbreviated_metadata.length-1){
            html_abbreviated_metadata += '<span class="meta-sep"></span>'
        }
    }
    let leaving_blank_space_html ="";
    if(md_data.metadata.title){
        leaving_blank_space_html+=`<div class="title-row"><span class="title">${md_data.metadata.title}</span></div>`
    }
    if(md_data.metadata.note){
        leaving_blank_space_html+=`<p class="note">————${md_data.metadata.note}</p>`
    }
    let mobanhtml=
`
        <a href="${outputFilePath.replace('dist/', '').replace('pictures/', '').split('.').slice(0, -1).join('.')+".html"}">
        <article class="card" tabindex="0" aria-label="${md_data.metadata.title?"摄影作品："+md_data.metadata.title:""}">
            <div class="card-image-wrapper">
                <img
                src="${outputFilePath.replace('dist/', '')}"
                alt="${md_data.note?md_data.note:''}"
                loading="lazy"
                width="600"
                height="400"
                >
                <div class="overlay" aria-hidden="true">
                    <div class="overlay-meta">
                        ${html_abbreviated_metadata}
                    </div>
                </div>
            </div>
            ${leaving_blank_space_html?`<div class="card-info">${leaving_blank_space_html}</div>`:""}
        </article>
        </a>
`
    return mobanhtml;
}
function parsing_markdown(filePath){
    const md_path = filePath.replace(/\.[^/.]+$/, '.md');
    if(!fs.existsSync(md_path)){
        return{metadata:{},html:""};
    }
    const md_data = fs.readFileSync(md_path,"utf-8")
    const match = md_data.match(/(?:^|\n)\s*---\s*\n([\s\S]*?)\n\s*---\s*(?:\n|$)/);
    const frontMatter = match ? match[1] : '';
    const markdownBody = md_data.replace(/(?:^|\n)\s*---\s*\n([\s\S]*?)\n\s*---\s*(?:\n|$)/, '');
    const metadata = frontMatter ? yaml.load(frontMatter) : {};
    console.log(metadata)
    const html = marked.parse(markdownBody);
    return{metadata,html}
}
processImage()