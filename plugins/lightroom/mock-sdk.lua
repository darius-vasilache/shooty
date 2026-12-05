-- A pretend Lightroom SDK, to run the plugin outside Lightroom.
local dir, sessionFile = arg[1], arg[2]
package.path = dir .. "/?.lua;" .. package.path
package.preload["Location"] = function() return sessionFile end
local log = {}
local photosByPath = {}
local catalog = {
  withWriteAccessDo = function(_, _, fn) fn() end,
  createCollectionSet = function(_, name) log[#log + 1] = "set:" .. name; return {} end,
  createKeyword = function(_, name) return { name = name } end,
  createCollection = function(_, name)
    log[#log + 1] = "collection:" .. name
    return { addPhotos = function(_, photos) log[#log + 1] = "added:" .. #photos end }
  end,
  findPhotoByPath = function(_, p) return photosByPath[p] end,
  addPhoto = function(_, p)
    if p:find("missing") then error("not found") end
    local photo = { meta = {} }
    function photo:addKeyword(k) log[#log + 1] = "kw:" .. k.name end
    function photo:setRawMetadata(k, v) log[#log + 1] = k .. "=" .. tostring(v) end
    photosByPath[p] = photo
    return photo
  end,
}
function import(name)
  if name == "LrApplication" then return { activeCatalog = function() return catalog end } end
  if name == "LrDialogs" then return { confirm = function() return "ok" end, message = function(_, m) log[#log + 1] = "msg:" .. m end } end
  if name == "LrFileUtils" then return { exists = function(p) local f = io.open(p) if f then f:close() return true end end, readFile = function(p) local f = io.open(p) local t = f:read("*a") f:close() return t end } end
  if name == "LrTasks" then return { startAsyncTask = function(fn) fn() end } end
end
dofile(dir .. "/Import.lua")
local all = table.concat(log, "\n")
assert(all:find("set:Nunta Ioana"), all)
assert(all:find("collection:01 %- Acasă"), all)
assert(all:find("pickStatus=1"), all)
assert(all:find("colorNameForLabel=red"), all)
assert(all:find("rating=3"), all)
assert(all:find("1 couldn't be found"), all)
print("lightroom mock ok")
