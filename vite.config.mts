import {defineConfig} from "vite";
import checker from "vite-plugin-checker";
import tsconfigPaths from "vite-tsconfig-paths";
import {LogLevel,RollupLog,LogHandler} from "rollup";
import {svelte} from "@sveltejs/vite-plugin-svelte";
import {Warning} from "svelte/compiler";
import {fileURLToPath} from "node:url";

type SvelteWarningHandler=(warning:Warning)=>void

const projectRoot:string=fileURLToPath(new URL(".",import.meta.url));

export default defineConfig({
    root:`${projectRoot}/web/html`,
    mode:"development",
    base:"",

    plugins:[
        svelte({
            configFile:`${projectRoot}/svelte.config.js`,
            onwarn:svelteWarningHandler,
        }),
        checker({
            typescript:true
        }),
        tsconfigPaths()
    ],

    css:{
        preprocessorOptions:{
            sass:{
                api:"modern",
            }
        }
    },

    resolve:{
        alias:{
            "@":`${projectRoot}/web`,
        }
    },

    build:{
        outDir:`${projectRoot}/build`,
        emptyOutDir:true,
        target:["esnext"],
        sourcemap:true,
        // emptyOutDir:true,
        minify:false,

        rollupOptions:{
            input:{
                "index":`${projectRoot}/web/html/index.html`,
            },

            onLog(level:LogLevel,log:RollupLog,handler:LogHandler):void
            {
                if (log.message.includes("Error when using sourcemap for reporting"))
                {
                    return;
                }

                handler(level,log);
            }
        }
    },

    // test:{
    //     root:`${__dirname}/tests`
    // }
});

/** custom svelte warning handler */
function svelteWarningHandler(warning:Warning,handler:SvelteWarningHandler):void
{
    // console.log("svelte warning:",warning.code);

    switch (warning.code)
    {
        case "css_unused_selector":
        return;
    }

    if (warning.code.includes("a11y"))
    {
        return;
    }

    handler(warning);
}
