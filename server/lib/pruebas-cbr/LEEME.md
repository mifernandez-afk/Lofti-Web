# Documentos sintéticos para las pruebas del verificador

Ninguno de estos archivos es un documento del Conservador ni trae datos de una
persona real. Están armados para que las pruebas de `cbr-documento.js` puedan
recorrer el camino completo —firma que valida, cadena que llega a una raíz
confiada, firma autofirmada que se rechaza— sin guardar en el repositorio un
certificado de verdad, que traería el nombre, el RUT y el domicilio de alguien.

- `firmado.pdf` — firmado con un certificado emitido por `raiz-ficticia.pem`.
  Es el único caso en que `firma.acreditada` puede salir `true`, y solo si esa
  raíz se pasa en `raicesAcreditadas`.
- `autofirmado.pdf` — mismo contenido, firmado con un certificado que se emitió
  a sí mismo, con el nombre y el correo @conservador.cl copiados. Es lo que
  arma un falsificador en dos minutos, y el verificador tiene que rechazarlo.
- `raiz-ficticia.pem` — la raíz de esa entidad inventada. Solo la usan las
  pruebas. **Nunca** va en la configuración del servidor: ahí van los
  certificados de las entidades acreditadas ante el Ministerio de Economía.

Las llaves privadas no están aquí ni en el repositorio, así que con estos
archivos no se puede firmar nada nuevo.
