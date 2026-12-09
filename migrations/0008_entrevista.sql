-- Caso guiado por la entrevista (rediseño): el estado de la entrevista (encuadre, preguntas,
-- respuestas) va junto al estado del agente, en JSON. NULL en los casos de /api/agente.
ALTER TABLE agentes ADD COLUMN entrevista TEXT;
