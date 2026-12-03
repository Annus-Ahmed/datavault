import{readFileSync,writeFileSync}from'node:fs';
import YAML from'yaml';
import Ajv from'ajv/dist/2020.js';
const response=await fetch('https://render.com/schema/render.yaml.json');if(!response.ok)throw new Error('Schema download failed');const schema=await response.json();writeFileSync('.demo/render-schema.json',JSON.stringify(schema));
const ajv=new Ajv({strict:false,allErrors:true,validateFormats:false});const validate=ajv.compile(schema);if(!validate(YAML.parse(readFileSync('render.yaml','utf8'))))throw new Error(JSON.stringify(validate.errors));console.log('Render Blueprint passes current public JSON schema. No resources were provisioned.');
