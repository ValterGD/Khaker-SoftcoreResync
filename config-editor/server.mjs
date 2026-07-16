import http from "node:http"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { exec } from "node:child_process"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const modRoot = path.resolve(__dirname, "..")
const configPath = path.join(modRoot, "config", "config.json5")
const publicDir = path.join(__dirname, "public")
const PORT = 17834

async function loadJson5() {
	const candidates = [
		path.join(modRoot, "node_modules", "json5", "dist", "index.js"),
		path.join(modRoot, "node_modules", "json5", "lib", "index.js"),
		path.join(modRoot, "node_modules", "json5", "dist", "index.mjs"),
	]
	for (const candidate of candidates) {
		if (fs.existsSync(candidate)) {
			return import(pathToFileURL(candidate).href)
		}
	}
	return import("json5")
}

const JSON5 = (await loadJson5()).default

function readConfigFile() {
	return fs.readFileSync(configPath, "utf8")
}

function parseConfig(text) {
	return JSON5.parse(text)
}

/**
 * Extract // comments for each config path from JSON5 source.
 * Uses preceding block comments and/or same-line inline comments.
 */
function extractDescriptions(source) {
	const descriptions = {}
	const lines = source.split(/\r?\n/)
	const stack = []
	let pending = []

	for (const rawLine of lines) {
		const line = rawLine.trim()
		if (!line) {
			pending = []
			continue
		}

		if (line.startsWith("//")) {
			pending.push(line.replace(/^\/\/\s?/, "").trim())
			continue
		}

		if (line === "{" ) {
			continue
		}

		if (line === "}" || line === "},") {
			stack.pop()
			pending = []
			continue
		}

		const match = line.match(/^([A-Za-z0-9_]+)\s*:\s*(.*)$/)
		if (!match) {
			pending = []
			continue
		}

		const key = match[1]
		let rest = match[2]
		const pathKey = [...stack, key].join(".")

		let inline = ""
		const inlineMatch = rest.match(/\/\/\s*(.*)$/)
		if (inlineMatch) {
			inline = inlineMatch[1].trim()
			rest = rest.slice(0, inlineMatch.index).trim()
		}

		const description = [...pending, inline].filter(Boolean).join(" ").trim()
		if (description) {
			descriptions[pathKey] = description
		}
		pending = []

		if (rest.startsWith("{")) {
			stack.push(key)
		}
	}

	return descriptions
}

/**
 * Apply deep value changes to JSON5 source text while preserving comments.
 */
function applyChangesToSource(source, changes) {
	let result = source
	for (const { path: keyPath, value } of changes) {
		result = setPathValue(result, keyPath.split("."), value)
	}
	return result
}

function setPathValue(source, pathParts, value) {
	const range = findObjectRangeForPath(source, pathParts.slice(0, -1))
	if (!range) {
		throw new Error(`Could not find path: ${pathParts.join(".")}`)
	}

	const lastKey = pathParts[pathParts.length - 1]
	const slice = source.slice(range.start, range.end)
	const keyRegex = new RegExp(`(^|[\\s,{])(${escapeRegExp(lastKey)})(\\s*:\\s*)(true|false|-?\\d+(?:\\.\\d+)?)`, "m")
	const match = keyRegex.exec(slice)
	if (!match) {
		throw new Error(`Could not find key "${lastKey}" at ${pathParts.join(".")}`)
	}

	const absoluteIndex = range.start + match.index + match[1].length
	const from = absoluteIndex + match[2].length + match[3].length
	const to = from + match[4].length
	const serialized = typeof value === "string" ? JSON.stringify(value) : String(value)
	return source.slice(0, from) + serialized + source.slice(to)
}

function findObjectRangeForPath(source, pathParts) {
	let start = 0
	let end = source.length

	for (const key of pathParts) {
		const slice = source.slice(start, end)
		const keyRegex = new RegExp(`(^|[\\s,{])(${escapeRegExp(key)})\\s*:\\s*\\{`, "m")
		const match = keyRegex.exec(slice)
		if (!match) {
			return null
		}
		const braceIndex = start + match.index + match[0].length - 1
		const objectEnd = findMatchingBrace(source, braceIndex)
		if (objectEnd < 0) {
			return null
		}
		start = braceIndex
		end = objectEnd + 1
	}

	return { start, end }
}

function findMatchingBrace(source, openIndex) {
	let depth = 0
	let inString = false
	let quote = ""
	let escaped = false
	let inLineComment = false
	let inBlockComment = false

	for (let i = openIndex; i < source.length; i++) {
		const ch = source[i]
		const next = source[i + 1]

		if (inLineComment) {
			if (ch === "\n") inLineComment = false
			continue
		}
		if (inBlockComment) {
			if (ch === "*" && next === "/") {
				inBlockComment = false
				i++
			}
			continue
		}
		if (inString) {
			if (escaped) {
				escaped = false
				continue
			}
			if (ch === "\\") {
				escaped = true
				continue
			}
			if (ch === quote) inString = false
			continue
		}
		if (ch === "/" && next === "/") {
			inLineComment = true
			i++
			continue
		}
		if (ch === "/" && next === "*") {
			inBlockComment = true
			i++
			continue
		}
		if (ch === '"' || ch === "'") {
			inString = true
			quote = ch
			continue
		}
		if (ch === "{") depth++
		if (ch === "}") {
			depth--
			if (depth === 0) return i
		}
	}
	return -1
}

function escapeRegExp(value) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function sendJson(res, status, payload) {
	const body = JSON.stringify(payload)
	res.writeHead(status, {
		"Content-Type": "application/json; charset=utf-8",
		"Content-Length": Buffer.byteLength(body),
	})
	res.end(body)
}

function contentType(filePath) {
	if (filePath.endsWith(".html")) return "text/html; charset=utf-8"
	if (filePath.endsWith(".css")) return "text/css; charset=utf-8"
	if (filePath.endsWith(".js")) return "text/javascript; charset=utf-8"
	return "application/octet-stream"
}

function openBrowser(url) {
	const command =
		process.platform === "win32"
			? `start "" "${url}"`
			: process.platform === "darwin"
				? `open "${url}"`
				: `xdg-open "${url}"`
	exec(command)
}

const server = http.createServer(async (req, res) => {
	try {
		const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`)

		if (req.method === "GET" && url.pathname === "/api/config") {
			const text = readConfigFile()
			return sendJson(res, 200, {
				path: configPath,
				config: parseConfig(text),
				descriptions: extractDescriptions(text),
			})
		}

		if (req.method === "POST" && url.pathname === "/api/save") {
			let raw = ""
			for await (const chunk of req) raw += chunk
			const body = JSON.parse(raw)
			const changes = Array.isArray(body.changes) ? body.changes : []
			if (changes.length === 0) {
				return sendJson(res, 400, { error: "No changes provided" })
			}

			const original = readConfigFile()
			const backupPath = `${configPath}.bak`
			if (!fs.existsSync(backupPath)) {
				fs.writeFileSync(backupPath, original, "utf8")
			}

			const updated = applyChangesToSource(original, changes)
			// Validate before writing
			parseConfig(updated)
			fs.writeFileSync(configPath, updated, "utf8")
			return sendJson(res, 200, {
				ok: true,
				saved: configPath,
				backup: backupPath,
				changeCount: changes.length,
			})
		}

		let filePath = path.join(publicDir, url.pathname === "/" ? "index.html" : url.pathname)
		filePath = path.normalize(filePath)
		if (!filePath.startsWith(publicDir)) {
			res.writeHead(403)
			return res.end("Forbidden")
		}
		if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
			res.writeHead(404)
			return res.end("Not found")
		}
		const data = fs.readFileSync(filePath)
		res.writeHead(200, { "Content-Type": contentType(filePath) })
		res.end(data)
	} catch (error) {
		sendJson(res, 500, { error: error instanceof Error ? error.message : String(error) })
	}
})

server.listen(PORT, "127.0.0.1", () => {
	const url = `http://127.0.0.1:${PORT}`
	console.log(`[Softcore Config Editor] ${url}`)
	console.log(`[Softcore Config Editor] Editing: ${configPath}`)
	console.log("Close this window to stop the editor.")
	openBrowser(url)
})
