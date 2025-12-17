import React, { useState, useRef } from 'react';
import { Upload, Settings, FileText, Image, FileType, Download, Volume2, RefreshCw } from 'lucide-react';
import * as mammoth from 'mammoth';

const DysTextAdapter = () => {
  const [text, setText] = useState('');
  const [librariesLoaded, setLibrariesLoaded] = useState(false);
  const [settings, setSettings] = useState({
    fontSize: 18,
    fontFamily: 'OpenDyslexic',
    lineHeight: 2,
    letterSpacing: 2,
    wordSpacing: 8,
    syllableColor: true,
    backgroundColor: '#FFFEF0',
    textColor: '#000000',
    textAlign: 'left',
    paragraphSpacing: 24
  });
  const [showSettings, setShowSettings] = useState(true);
  const fileInputRef = useRef(null);
  const [isReading, setIsReading] = useState(false);

  // Chargement des bibliothèques externes
  React.useEffect(() => {
    const loadLibraries = async () => {
      try {
        // Charger PDF.js
        if (!window['pdfjs-dist/build/pdf']) {
          const script1 = document.createElement('script');
          script1.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
          script1.async = true;
          document.head.appendChild(script1);
          
          await new Promise((resolve, reject) => {
            script1.onload = resolve;
            script1.onerror = reject;
          });
        }
        
        // Charger JSZip
        if (!window.JSZip) {
          const script2 = document.createElement('script');
          script2.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
          script2.async = true;
          document.head.appendChild(script2);
          
          await new Promise((resolve, reject) => {
            script2.onload = resolve;
            script2.onerror = reject;
          });
        }
        
        setLibrariesLoaded(true);
      } catch (error) {
        console.error('Erreur lors du chargement des bibliothèques:', error);
        setLibrariesLoaded(true); // Continuer même en cas d'erreur
      }
    };
    
    loadLibraries();
  }, []);

  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const fileType = file.type;
    const fileName = file.name.toLowerCase();

    setLoading(true);
    setLoadingMessage('Chargement du fichier...');

    try {
      if (fileType === 'text/plain') {
        setLoadingMessage('Lecture du fichier texte...');
        const text = await file.text();
        setText(text);
      } else if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
        setLoadingMessage('Extraction du texte depuis le PDF...');
        const arrayBuffer = await file.arrayBuffer();
        const pdfText = await extractTextFromPDF(arrayBuffer);
        setText(pdfText);
      } else if (fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || fileName.endsWith('.docx')) {
        setLoadingMessage('Lecture du document Word...');
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        setText(result.value);
      } else if (fileType === 'application/vnd.oasis.opendocument.text' || fileName.endsWith('.odt')) {
        setLoadingMessage('Lecture du document ODT...');
        const text = await extractTextFromODT(file);
        setText(text);
      } else if (fileType.startsWith('image/')) {
        alert('L\'extraction de texte depuis les images nécessite une API OCR externe. Pour cette démo, veuillez copier-coller le texte manuellement.');
      } else {
        alert('Format de fichier non supporté. Formats acceptés : .txt, .pdf, .docx, .odt');
      }
    } catch (error) {
      console.error('Erreur:', error);
      alert('Erreur lors de la lecture du fichier: ' + error.message);
    } finally {
      setLoading(false);
      setLoadingMessage('');
    }
  };

  const extractTextFromPDF = async (arrayBuffer) => {
    try {
      const pdfjsLib = window['pdfjs-dist/build/pdf'];
      
      if (!pdfjsLib) {
        throw new Error('PDF.js n\'est pas encore chargé. Veuillez réessayer dans quelques secondes.');
      }

      if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      }

      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      
      let fullText = '';
      
      for (let i = 1; i <= pdf.numPages; i++) {
        setLoadingMessage(`Extraction page ${i}/${pdf.numPages}...`);
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        
        const pageText = textContent.items
          .map(item => item.str)
          .join(' ')
          .replace(/\s+/g, ' ');
        
        fullText += pageText + '\n\n';
      }
      
      return fullText.trim();
    } catch (error) {
      throw new Error('Impossible de lire le PDF: ' + error.message);
    }
  };

  const extractTextFromODT = async (file) => {
    try {
      const JSZip = window.JSZip;
      
      if (!JSZip) {
        throw new Error('JSZip n\'est pas encore chargé. Veuillez réessayer dans quelques secondes.');
      }

      const arrayBuffer = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuffer);
      
      const contentXml = await zip.file('content.xml').async('string');
      
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(contentXml, 'text/xml');
      
      const textNodes = xmlDoc.getElementsByTagName('text:p');
      let extractedText = '';
      
      for (let i = 0; i < textNodes.length; i++) {
        const nodeText = textNodes[i].textContent.trim();
        if (nodeText) {
          extractedText += nodeText + '\n\n';
        }
      }
      
      return extractedText.trim() || 'Aucun texte trouvé dans le document ODT';
    } catch (error) {
      throw new Error('Impossible de lire le fichier ODT: ' + error.message);
    }
  };

  const colorSyllables = (word) => {
    if (!settings.syllableColor) return word;
    
    const vowels = 'aeiouyàâäéèêëïîôùûü';
    const syllables = [];
    let currentSyllable = '';
    
    for (let i = 0; i < word.length; i++) {
      currentSyllable += word[i];
      if (vowels.includes(word[i].toLowerCase())) {
        let j = i + 1;
        while (j < word.length && !vowels.includes(word[j].toLowerCase())) {
          currentSyllable += word[j];
          j++;
        }
        syllables.push(currentSyllable);
        currentSyllable = '';
        i = j - 1;
      }
    }
    
    if (currentSyllable) syllables.push(currentSyllable);
    
    return syllables.map((syl, idx) => (
      <span key={idx} style={{ color: idx % 2 === 0 ? '#0066CC' : '#CC0066' }}>
        {syl}
      </span>
    ));
  };

  const renderText = () => {
    if (!text) return null;
    
    const paragraphs = text.split('\n').filter(p => p.trim());
    
    return paragraphs.map((para, pIdx) => {
      const words = para.split(' ');
      return (
        <p key={pIdx} style={{ marginBottom: `${settings.paragraphSpacing}px` }}>
          {words.map((word, wIdx) => (
            <span key={wIdx}>
              {colorSyllables(word)}
              {wIdx < words.length - 1 && ' '}
            </span>
          ))}
        </p>
      );
    });
  };

  const readText = () => {
    if ('speechSynthesis' in window) {
      if (isReading) {
        window.speechSynthesis.cancel();
        setIsReading(false);
      } else {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'fr-FR';
        utterance.rate = 0.9;
        utterance.onend = () => setIsReading(false);
        window.speechSynthesis.speak(utterance);
        setIsReading(true);
      }
    } else {
      alert('La synthèse vocale n\'est pas supportée par votre navigateur.');
    }
  };

  const exportText = () => {
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'texte-adapte.txt';
    a.click();
  };

  const fontOptions = [
    { value: 'OpenDyslexic', label: 'OpenDyslexic (recommandée)' },
    { value: 'Arial', label: 'Arial' },
    { value: 'Comic Sans MS', label: 'Comic Sans MS' },
    { value: 'Verdana', label: 'Verdana' },
    { value: 'Calibri', label: 'Calibri' }
  ];

  return (
    <div style={{ 
      minHeight: '100vh', 
      backgroundColor: '#f5f5f5',
      fontFamily: 'Arial, sans-serif'
    }}>
      <style>{`
        @font-face {
          font-family: 'OpenDyslexic';
          src: url('https://cdnjs.cloudflare.com/ajax/libs/open-dyslexic/3.0.0/OpenDyslexic-Regular.woff2') format('woff2');
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
      
      {/* Header */}
      <div style={{
        backgroundColor: '#4A90E2',
        color: 'white',
        padding: '20px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}>
        <h1 style={{ margin: 0, fontSize: '28px', fontWeight: 'bold' }}>
          📚 Adaptateur de texte pour enfants Dys
        </h1>
        <p style={{ margin: '8px 0 0 0', opacity: 0.9 }}>
          Personnalisez la lecture pour une meilleure accessibilité
        </p>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', padding: '20px' }}>
        {/* Panel des paramètres */}
        <div style={{
          flex: '0 0 350px',
          backgroundColor: 'white',
          borderRadius: '8px',
          padding: '20px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
          height: 'fit-content'
        }}>
          <button
            onClick={() => setShowSettings(!showSettings)}
            style={{
              width: '100%',
              padding: '12px',
              backgroundColor: '#4A90E2',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              fontSize: '16px',
              fontWeight: 'bold',
              marginBottom: '16px'
            }}
          >
            <Settings size={20} />
            {showSettings ? 'Masquer' : 'Afficher'} les paramètres
          </button>

          {showSettings && (
            <div>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Police d'écriture
                </label>
                <select
                  value={settings.fontFamily}
                  onChange={(e) => setSettings({...settings, fontFamily: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '6px',
                    border: '1px solid #ddd',
                    fontSize: '14px'
                  }}
                >
                  {fontOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Taille du texte: {settings.fontSize}px
                </label>
                <input
                  type="range"
                  min="12"
                  max="36"
                  value={settings.fontSize}
                  onChange={(e) => setSettings({...settings, fontSize: parseInt(e.target.value)})}
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Hauteur de ligne: {settings.lineHeight}
                </label>
                <input
                  type="range"
                  min="1"
                  max="3"
                  step="0.1"
                  value={settings.lineHeight}
                  onChange={(e) => setSettings({...settings, lineHeight: parseFloat(e.target.value)})}
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Espacement des lettres: {settings.letterSpacing}px
                </label>
                <input
                  type="range"
                  min="0"
                  max="10"
                  value={settings.letterSpacing}
                  onChange={(e) => setSettings({...settings, letterSpacing: parseInt(e.target.value)})}
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Espacement des mots: {settings.wordSpacing}px
                </label>
                <input
                  type="range"
                  min="0"
                  max="20"
                  value={settings.wordSpacing}
                  onChange={(e) => setSettings({...settings, wordSpacing: parseInt(e.target.value)})}
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Espacement des paragraphes: {settings.paragraphSpacing}px
                </label>
                <input
                  type="range"
                  min="8"
                  max="48"
                  value={settings.paragraphSpacing}
                  onChange={(e) => setSettings({...settings, paragraphSpacing: parseInt(e.target.value)})}
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={settings.syllableColor}
                    onChange={(e) => setSettings({...settings, syllableColor: e.target.checked})}
                    style={{ width: '18px', height: '18px' }}
                  />
                  <span style={{ fontWeight: 'bold', color: '#333' }}>Colorer les syllabes</span>
                </label>
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Couleur de fond
                </label>
                <input
                  type="color"
                  value={settings.backgroundColor}
                  onChange={(e) => setSettings({...settings, backgroundColor: e.target.value})}
                  style={{ width: '100%', height: '40px', cursor: 'pointer', border: '1px solid #ddd', borderRadius: '6px' }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Couleur du texte
                </label>
                <input
                  type="color"
                  value={settings.textColor}
                  onChange={(e) => setSettings({...settings, textColor: e.target.value})}
                  style={{ width: '100%', height: '40px', cursor: 'pointer', border: '1px solid #ddd', borderRadius: '6px' }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                  Alignement
                </label>
                <select
                  value={settings.textAlign}
                  onChange={(e) => setSettings({...settings, textAlign: e.target.value})}
                  style={{
                    width: '100%',
                    padding: '10px',
                    borderRadius: '6px',
                    border: '1px solid #ddd',
                    fontSize: '14px'
                  }}
                >
                  <option value="left">Gauche</option>
                  <option value="justify">Justifié</option>
                  <option value="center">Centré</option>
                </select>
              </div>

              <button
                onClick={() => setSettings({
                  fontSize: 18,
                  fontFamily: 'OpenDyslexic',
                  lineHeight: 2,
                  letterSpacing: 2,
                  wordSpacing: 8,
                  syllableColor: true,
                  backgroundColor: '#FFFEF0',
                  textColor: '#000000',
                  textAlign: 'left',
                  paragraphSpacing: 24
                })}
                style={{
                  width: '100%',
                  padding: '10px',
                  backgroundColor: '#E8E8E8',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  fontSize: '14px'
                }}
              >
                <RefreshCw size={16} />
                Réinitialiser
              </button>
            </div>
          )}
        </div>

        {/* Zone principale */}
        <div style={{ flex: '1', minWidth: '300px' }}>
          {/* Actions */}
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '20px',
            marginBottom: '20px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
          }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.pdf,.docx,.odt,.jpg,.jpeg,.png"
              onChange={handleFileUpload}
              style={{ display: 'none' }}
            />
            
            {loading && (
              <div style={{
                padding: '16px',
                backgroundColor: '#E3F2FD',
                borderRadius: '6px',
                marginBottom: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                color: '#1976D2'
              }}>
                <div style={{
                  width: '24px',
                  height: '24px',
                  border: '3px solid #1976D2',
                  borderTop: '3px solid transparent',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }}></div>
                <span style={{ fontWeight: 'bold' }}>{loadingMessage}</span>
              </div>
            )}
            
            {!librariesLoaded && (
              <div style={{
                padding: '12px',
                backgroundColor: '#FFF3CD',
                borderRadius: '6px',
                marginBottom: '12px',
                color: '#856404',
                fontSize: '13px'
              }}>
                ⏳ Chargement des bibliothèques pour PDF et ODT...
              </div>
            )}
            
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                style={{
                  padding: '12px 20px',
                  backgroundColor: loading ? '#cccccc' : '#5CB85C',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '14px',
                  fontWeight: 'bold',
                  opacity: loading ? 0.6 : 1
                }}
              >
                <Upload size={18} />
                Importer un fichier
              </button>
              
              <div style={{
                fontSize: '12px',
                color: '#666',
                marginTop: '8px',
                fontStyle: 'italic'
              }}>
                Formats acceptés : .txt, .pdf, .docx, .odt
              </div>

              {text && (
                <>
                  <button
                    onClick={readText}
                    style={{
                      padding: '12px 20px',
                      backgroundColor: isReading ? '#D9534F' : '#5BC0DE',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '14px',
                      fontWeight: 'bold'
                    }}
                  >
                    <Volume2 size={18} />
                    {isReading ? 'Arrêter' : 'Lire le texte'}
                  </button>

                  <button
                    onClick={exportText}
                    style={{
                      padding: '12px 20px',
                      backgroundColor: '#F0AD4E',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '14px',
                      fontWeight: 'bold'
                    }}
                  >
                    <Download size={18} />
                    Exporter
                  </button>
                </>
              )}
            </div>

            <div style={{ marginTop: '16px' }}>
              <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold', color: '#333' }}>
                Ou saisissez/collez votre texte :
              </label>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Collez ou tapez votre texte ici..."
                style={{
                  width: '100%',
                  minHeight: '120px',
                  padding: '12px',
                  borderRadius: '6px',
                  border: '1px solid #ddd',
                  fontSize: '14px',
                  fontFamily: 'inherit',
                  resize: 'vertical'
                }}
              />
            </div>
          </div>

          {/* Zone de prévisualisation */}
          <div style={{
            backgroundColor: settings.backgroundColor,
            borderRadius: '8px',
            padding: '32px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
            minHeight: '400px'
          }}>
            <div style={{
              fontFamily: settings.fontFamily,
              fontSize: `${settings.fontSize}px`,
              lineHeight: settings.lineHeight,
              letterSpacing: `${settings.letterSpacing}px`,
              wordSpacing: `${settings.wordSpacing}px`,
              color: settings.textColor,
              textAlign: settings.textAlign
            }}>
              {text ? renderText() : (
                <p style={{ color: '#999', textAlign: 'center', marginTop: '60px' }}>
                  Importez un fichier ou saisissez du texte pour commencer...
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DysTextAdapter;
