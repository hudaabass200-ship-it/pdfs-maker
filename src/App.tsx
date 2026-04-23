/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
// @ts-ignore
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { GoogleGenAI } from '@google/genai';

// Configure PDF.js worker
// @ts-ignore
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });

export default function App() {
  const [text, setText] = useState(() => localStorage.getItem('thesis_extracted_text') || '');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState(0);
  const [summaryType, setSummaryType] = useState<'brief' | 'long'>('brief');
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');

  useEffect(() => {
    localStorage.setItem('thesis_extracted_text', text);
  }, [text]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setExtractionProgress(0);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const typedarray = new Uint8Array(e.target?.result as ArrayBuffer);
      const pdf = await pdfjsLib.getDocument(typedarray).promise;
      let fullText = '';
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        fullText += content.items.map((item: any) => item.str).join(' ');
        setExtractionProgress(Math.round((i / pdf.numPages) * 100));
      }
      setText(fullText);
      setLoading(false);
      setExtractionProgress(0);
    };
    reader.readAsArrayBuffer(file);
  };

  const summarize = async () => {
    if (!text) return;
    setLoading(true);
    try {
      const prompt = `
        You are a top-tier academic assistant for a graduation project advisor.
        YOUR TASK: Summarize the provided PDF text strictly and ONLY using the information contained within the text.
        
        STRICT RULES:
        1. DO NOT add any information, context, or knowledge from outside the provided text.
        2. IF the information is not in the text, DO NOT invent or assume it.
        3. Maintain a strictly scientific and professional academic style.
        4. Focus exclusively on the content of the PDF provided.
        
        Language: ${language === 'ar' ? 'Arabic (Professional Academic style)' : 'English (Formal Academic style)'}.
        Summary Type: ${summaryType === 'brief' ? 'Concise/Brief (focus on core contribution)' : 'Detailed/Long (include methodology and results)'}.
        
        Text to summarize:
        ${text.substring(0, 15000)}
      `;
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });
      setSummary(response.text || 'لم يتم العثور على ملخص.');
    } catch (error) {
      console.error(error);
      setSummary('حدث خطأ أثناء التلخيص. يرجى المحاولة مرة أخرى.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-8 font-sans">
      <header className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">تلخيص رسائل التخرج العلمية</h1>
        <p className="mt-2 text-slate-600">أداة احترافية لتلخيص ملفات الـ PDF لمشروع تخرجك</p>
      </header>

      <main className="max-w-2xl mx-auto space-y-8 bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
        <input 
          type="file" 
          accept="application/pdf" 
          onChange={handleFileUpload} 
          className="block w-full text-sm text-slate-500 file:mr-4 file:py-2.5 file:px-6 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer" 
        />
        
        {(loading || extractionProgress > 0) && (
          <div className="w-full bg-slate-200 rounded-full h-2">
            <div className="bg-blue-600 h-2 rounded-full transition-all duration-300" style={{ width: `${extractionProgress}%` }}></div>
            <p className="text-xs text-slate-500 mt-2 text-center">جاري استخراج النص: {extractionProgress}%</p>
          </div>
        )}
        
        {text && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] uppercase tracking-wider font-bold text-slate-500 block mb-2">نوع الملخص</label>
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  <button 
                    onClick={() => setSummaryType('brief')}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all ${summaryType === 'brief' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'}`}
                  >
                    مختصر
                  </button>
                  <button 
                    onClick={() => setSummaryType('long')}
                    className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all ${summaryType === 'long' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'}`}
                  >
                    تفصيلي
                  </button>
                </div>
              </div>
              
              <div>
                <label className="text-[10px] uppercase tracking-wider font-bold text-slate-500 block mb-2">اللغة</label>
                <select 
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'ar' | 'en')}
                  className="w-full bg-slate-100 border border-slate-200 rounded-xl p-2 text-xs font-medium focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  <option value="ar">العربية (Professional Academic)</option>
                  <option value="en">English (Professional Academic)</option>
                </select>
              </div>
            </div>

            <button 
              onClick={summarize}
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 disabled:opacity-50 transition-all"
            >
              {loading ? 'جاري العمل...' : 'ابدأ التلخيص العلمي'}
            </button>
          </div>
        )}

        {summary && (
          <div className="mt-8 p-6 bg-slate-50 border border-slate-200 rounded-2xl">
            <h2 className="text-sm font-bold text-slate-900 mb-4 uppercase tracking-wider">الملخص العلمي:</h2>
            <div className="text-slate-800 whitespace-pre-wrap leading-relaxed font-serif">{summary}</div>
          </div>
        )}
      </main>
    </div>
  );
}
